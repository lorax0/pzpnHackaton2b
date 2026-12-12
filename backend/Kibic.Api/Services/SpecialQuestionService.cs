using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface ISpecialQuestionService
{
    Task<IReadOnlyList<QuestionDto>> ForMatchAsync(int matchId, Guid? userId, CancellationToken ct);
    Task<QuestionDto> AnswerAsync(Guid userId, int matchId, int questionId, int option, CancellationToken ct);

    Task<IReadOnlyList<AdminQuestionDto>> AdminListAsync(int matchId, CancellationToken ct);
    Task<AdminQuestionDto> CreateAsync(int matchId, CreateQuestionRequest request, CancellationToken ct);
    Task<AdminQuestionDto> CloseAsync(int questionId, CancellationToken ct);
    Task<AdminQuestionDto> ResolveAsync(int questionId, int correctOption, CancellationToken ct);
}

public class SpecialQuestionService(AppDbContext db, IPointsService points, TimeProvider clock) : ISpecialQuestionService
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public async Task<IReadOnlyList<QuestionDto>> ForMatchAsync(int matchId, Guid? userId, CancellationToken ct)
    {
        var questions = await db.SpecialQuestions.AsNoTracking()
            .Where(q => q.MatchId == matchId)
            .OrderByDescending(q => q.CreatedAt)
            .ToListAsync(ct);
        if (questions.Count == 0) return [];

        var ids = questions.Select(q => q.Id).ToList();
        var counts = await CountsAsync(ids, ct);

        MatchCard? card = null;
        Dictionary<int, SpecialAnswer> mine = [];
        if (userId is { } uid)
        {
            card = await db.MatchCards.AsNoTracking().FirstOrDefaultAsync(c => c.UserId == uid && c.MatchId == matchId, ct);
            if (card is not null)
                mine = await db.SpecialAnswers.AsNoTracking()
                    .Where(a => a.MatchCardId == card.Id)
                    .ToDictionaryAsync(a => a.QuestionId, ct);
        }

        return questions.Select(q => ToDto(q, card, mine.GetValueOrDefault(q.Id), counts.GetValueOrDefault(q.Id) ?? new int[q.Options.Count])).ToList();
    }

    public async Task<QuestionDto> AnswerAsync(Guid userId, int matchId, int questionId, int option, CancellationToken ct)
    {
        var q = await db.SpecialQuestions.FirstOrDefaultAsync(x => x.Id == questionId && x.MatchId == matchId, ct)
                ?? throw AppException.NotFound("Nie ma takiego pytania.");
        var card = await db.MatchCards.FirstOrDefaultAsync(c => c.UserId == userId && c.MatchId == matchId, ct);

        if (LockReason(q, card) is { } reason) throw AppException.Conflict(reason);
        if (option < 0 || option >= q.Options.Count) throw AppException.BadRequest("Nie ma takiej odpowiedzi.");

        db.SpecialAnswers.Add(new SpecialAnswer { QuestionId = q.Id, MatchCardId = card!.Id, Option = option, AnsweredAt = Now });
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            throw AppException.Conflict("Już odpowiedziałeś na to pytanie.");
        }

        return (await ForMatchAsync(matchId, userId, ct)).First(x => x.Id == q.Id);
    }

    public async Task<IReadOnlyList<AdminQuestionDto>> AdminListAsync(int matchId, CancellationToken ct)
    {
        var questions = await db.SpecialQuestions.AsNoTracking()
            .Where(q => q.MatchId == matchId).OrderByDescending(q => q.CreatedAt).ToListAsync(ct);
        var ids = questions.Select(q => q.Id).ToList();
        var counts = await CountsAsync(ids, ct);
        return questions.Select(q => ToAdminDto(q, counts.GetValueOrDefault(q.Id) ?? new int[q.Options.Count])).ToList();
    }

    public async Task<AdminQuestionDto> CreateAsync(int matchId, CreateQuestionRequest r, CancellationToken ct)
    {
        var match = await db.Matches.FirstOrDefaultAsync(m => m.Id == matchId, ct)
                    ?? throw AppException.NotFound("Nie ma takiego meczu.");
        if (match.Status is MatchStatus.Finished or MatchStatus.Settled)
            throw AppException.Conflict("Mecz już się skończył.");

        var text = (r.Text ?? "").Trim();
        var options = (r.Options ?? []).Select(o => (o ?? "").Trim()).Where(o => o.Length > 0).ToList();
        var sponsor = string.IsNullOrWhiteSpace(r.Sponsor) ? null : r.Sponsor.Trim();

        if (text.Length is < 5 or > 140) throw AppException.BadRequest("Treść pytania: 5–140 znaków.");
        if (options.Count is < 2 or > 4) throw AppException.BadRequest("Podaj 2–4 odpowiedzi.");
        if (options.Any(o => o.Length > 40)) throw AppException.BadRequest("Odpowiedź może mieć maks. 40 znaków.");
        if (options.Distinct(StringComparer.OrdinalIgnoreCase).Count() != options.Count)
            throw AppException.BadRequest("Odpowiedzi muszą się różnić.");
        if (sponsor is { Length: > 40 }) throw AppException.BadRequest("Nazwa sponsora: maks. 40 znaków.");
        if (r.Points is < 10 or > 500) throw AppException.BadRequest("Punkty: 10–500.");
        if (r.DurationMinutes is < 1 or > 30) throw AppException.BadRequest("Czas na odpowiedź: 1–30 minut.");

        var q = new SpecialQuestion
        {
            MatchId = matchId,
            Text = text,
            Options = options,
            Audience = r.Audience,
            Sponsor = sponsor,
            Points = r.Points,
            CreatedAt = Now,
            ClosesAt = Now.AddMinutes(r.DurationMinutes)
        };
        db.SpecialQuestions.Add(q);
        await db.SaveChangesAsync(ct);
        return ToAdminDto(q, new int[options.Count]);
    }

    public async Task<AdminQuestionDto> CloseAsync(int questionId, CancellationToken ct)
    {
        var q = await db.SpecialQuestions.FirstOrDefaultAsync(x => x.Id == questionId, ct)
                ?? throw AppException.NotFound("Nie ma takiego pytania.");
        if (q.ClosesAt > Now) q.ClosesAt = Now;
        await db.SaveChangesAsync(ct);
        return (await AdminListAsync(q.MatchId, ct)).First(x => x.Id == q.Id);
    }

    public async Task<AdminQuestionDto> ResolveAsync(int questionId, int correctOption, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        // Blokada wiersza — dwa kliknięcia „rozstrzygnij” nie wypłacą punktów podwójnie.
        var q = await db.SpecialQuestions
                    .FromSqlInterpolated($"SELECT * FROM \"SpecialQuestions\" WHERE \"Id\" = {questionId} FOR UPDATE")
                    .FirstOrDefaultAsync(ct)
                ?? throw AppException.NotFound("Nie ma takiego pytania.");
        if (q.ResolvedAt is not null) throw AppException.Conflict("Pytanie jest już rozstrzygnięte.");
        if (correctOption < 0 || correctOption >= q.Options.Count) throw AppException.BadRequest("Nie ma takiej odpowiedzi.");

        var now = Now;
        if (q.ClosesAt > now) q.ClosesAt = now; // rozstrzygnięcie zamyka głosowanie
        q.CorrectOption = correctOption;
        q.ResolvedAt = now;

        var answers = await db.SpecialAnswers
            .Include(a => a.MatchCard).ThenInclude(c => c.User)
            .Where(a => a.QuestionId == q.Id)
            .ToListAsync(ct);
        var label = q.Sponsor is null ? "Pytanie specjalne" : $"Pytanie specjalne ({q.Sponsor})";
        foreach (var a in answers)
        {
            a.Points = a.Option == correctOption ? ScoringRules.Apply(q.Points, a.MatchCard.Mode) : 0;
            if (a.Points == 0) continue;
            a.MatchCard.Points += a.Points.Value;
            points.Award(a.MatchCard.User, a.Points.Value, label, q.MatchId);
        }

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return (await AdminListAsync(q.MatchId, ct)).First(x => x.Id == q.Id);
    }

    private async Task<Dictionary<int, int[]>> CountsAsync(List<int> questionIds, CancellationToken ct)
    {
        var rows = await db.SpecialAnswers.AsNoTracking()
            .Where(a => questionIds.Contains(a.QuestionId))
            .GroupBy(a => new { a.QuestionId, a.Option })
            .Select(g => new { g.Key.QuestionId, g.Key.Option, Count = g.Count() })
            .ToListAsync(ct);
        var sizes = await db.SpecialQuestions.AsNoTracking().Where(q => questionIds.Contains(q.Id))
            .ToDictionaryAsync(q => q.Id, q => q.Options.Count, ct);
        var result = sizes.ToDictionary(s => s.Key, s => new int[s.Value]);
        foreach (var r in rows)
            if (r.Option < result[r.QuestionId].Length) result[r.QuestionId][r.Option] = r.Count;
        return result;
    }

    private QuestionState StateOf(SpecialQuestion q) =>
        q.ResolvedAt is not null ? QuestionState.Resolved : q.ClosesAt > Now ? QuestionState.Open : QuestionState.Closed;

    /// <summary>Dlaczego kibic nie może odpowiedzieć (null = może).</summary>
    private string? LockReason(SpecialQuestion q, MatchCard? card, SpecialAnswer? mine = null)
    {
        if (StateOf(q) != QuestionState.Open) return "Głosowanie jest zamknięte.";
        if (mine is not null) return "Już odpowiedziałeś.";
        if (card?.CheckedInAt is null)
            return q.Audience == QuestionAudience.Stadium
                ? "Pytanie tylko dla kibiców na stadionie — zamelduj się przy bramie."
                : "Zamelduj się (stadion albo TV), żeby odpowiadać.";
        if (q.Audience == QuestionAudience.Stadium && card.Mode != CardMode.Stadium)
            return "Pytanie tylko dla kibiców na stadionie.";
        return null;
    }

    private QuestionDto ToDto(SpecialQuestion q, MatchCard? card, SpecialAnswer? mine, int[] counts)
    {
        var state = StateOf(q);
        var total = counts.Sum();
        var showResults = mine is not null || state != QuestionState.Open;
        var lockReason = LockReason(q, card, mine);
        return new QuestionDto(
            q.Id, q.Text, q.Options, q.Audience, q.Sponsor,
            ScoringRules.Apply(q.Points, card?.Mode == CardMode.Stadium && card.CheckedInAt != null ? CardMode.Stadium : CardMode.Couch),
            q.ClosesAt, state, q.CorrectOption, mine?.Option, mine?.Points,
            lockReason is null, lockReason,
            showResults ? Percentages(counts) : null,
            total);
    }

    private AdminQuestionDto ToAdminDto(SpecialQuestion q, int[] counts) =>
        new(q.Id, q.Text, q.Options, q.Audience, q.Sponsor, q.Points, q.ClosesAt, StateOf(q), q.CorrectOption,
            counts, counts.Sum(), q.CorrectOption is { } c && c < counts.Length ? counts[c] : 0);

    /// <summary>Procenty sumujące się do 100 (metoda największych reszt).</summary>
    private static int[] Percentages(int[] counts)
    {
        var total = counts.Sum();
        if (total == 0) return new int[counts.Length];
        var exact = counts.Select(c => c * 100.0 / total).ToArray();
        var result = exact.Select(e => (int)Math.Floor(e)).ToArray();
        var rest = 100 - result.Sum();
        foreach (var i in exact.Select((e, i) => (frac: e - Math.Floor(e), i)).OrderByDescending(x => x.frac).Take(rest).Select(x => x.i))
            result[i]++;
        return result;
    }
}
