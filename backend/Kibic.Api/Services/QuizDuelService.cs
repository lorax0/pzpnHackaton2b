using System.Security.Cryptography;
using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IQuizDuelService
{
    Task<QuizDuelDto> QueueAsync(Guid userId, CancellationToken ct);
    Task<QuizDuelDto?> GetActiveAsync(Guid userId, CancellationToken ct);
    Task<QuizDuelDto> GetAsync(Guid userId, int duelId, CancellationToken ct);
    Task<QuizDuelDto> AnswerAsync(Guid userId, int duelId, QuizDuelAnswerRequest answer, CancellationToken ct);
    Task<QuizDuelDto> PlayBotAsync(Guid userId, int duelId, CancellationToken ct);
    Task<QuizDuelDto> CancelAsync(Guid userId, int duelId, CancellationToken ct);
}

/// <summary>
/// Pojedynek na wiedzę o kadrze. Rundy toczą się wg zegara serwera: pytanie otwiera się o OpenAt,
/// trwa do OpenAt + limit albo do odpowiedzi obu graczy, potem jest krótka przerwa na pokazanie wyniku.
/// Stan „dogania” czas przy każdym odczycie (pod blokadą wiersza), więc nie trzeba tła ani timerów.
/// </summary>
public class QuizDuelService(AppDbContext db, IPointsService points, TimeProvider clock) : IQuizDuelService
{
    private static readonly TimeSpan QueueTtl = TimeSpan.FromMinutes(3);
    private static readonly TimeSpan Grace = TimeSpan.FromMilliseconds(800);
    private static readonly TimeZoneInfo Poland = TimeZoneInfo.FindSystemTimeZoneById("Europe/Warsaw");
    private const long MatchmakingLock = 0x4B49425155495A; // "KIBQUIZ"
    private DateTime Now => clock.GetUtcNow().UtcDateTime;
    /// <summary>Pojedynek zakończył się w tym żądaniu — trzeba rozdać nagrody (dokładnie raz, pod blokadą).</summary>
    private bool justFinished;

    public async Task<QuizDuelDto> QueueAsync(Guid userId, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync($"SELECT pg_advisory_xact_lock({MatchmakingLock})", ct);

        var mine = await db.QuizDuels
            .Where(d => (d.PlayerAId == userId || d.PlayerBId == userId)
                        && (d.Status == DuelStatus.Waiting || d.Status == DuelStatus.Active))
            .Select(d => (int?)d.Id).FirstOrDefaultAsync(ct);
        if (mine is { } existing)
        {
            await tx.CommitAsync(ct);
            return await GetAsync(userId, existing, ct);
        }

        var since = Now - QueueTtl;
        var waiting = await db.QuizDuels
            .Where(d => d.Status == DuelStatus.Waiting && d.PlayerAId != userId && d.CreatedAt > since)
            .OrderBy(d => d.CreatedAt)
            .FirstOrDefaultAsync(ct);
        if (waiting is not null)
        {
            waiting.PlayerBId = userId;
            Start(waiting);
        }
        else
        {
            waiting = new QuizDuel { PlayerAId = userId, CreatedAt = Now };
            db.QuizDuels.Add(waiting);
        }
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return await GetAsync(userId, waiting.Id, ct);
    }

    public async Task<QuizDuelDto?> GetActiveAsync(Guid userId, CancellationToken ct)
    {
        var id = await db.QuizDuels
            .Where(d => (d.PlayerAId == userId || d.PlayerBId == userId)
                        && (d.Status == DuelStatus.Waiting || d.Status == DuelStatus.Active))
            .OrderByDescending(d => d.CreatedAt)
            .Select(d => (int?)d.Id).FirstOrDefaultAsync(ct);
        return id is { } duelId ? await GetAsync(userId, duelId, ct) : null;
    }

    public Task<QuizDuelDto> GetAsync(Guid userId, int duelId, CancellationToken ct) =>
        MutateAsync(userId, duelId, _ => { }, ct);

    public Task<QuizDuelDto> AnswerAsync(Guid userId, int duelId, QuizDuelAnswerRequest answer, CancellationToken ct) =>
        MutateAsync(userId, duelId, duel =>
        {
            if (duel.Status != DuelStatus.Active) throw AppException.Conflict("Pojedynek nie trwa.");
            var round = duel.Rounds.Single(r => r.Number == duel.CurrentRound);
            if (answer.Round != round.Number || round.ResolvedAt is not null || Now < round.OpenAt)
                throw AppException.Conflict("To pytanie jest już zamknięte.");
            if (answer.Choice is < 0 or > 3) throw AppException.BadRequest("Niepoprawna odpowiedź.");

            var isA = duel.PlayerAId == userId;
            if ((isA ? round.AChoice : round.BChoice) is not null && (isA || !duel.IsBot))
                throw AppException.Conflict("Już odpowiedziałeś.");
            if (isA) (round.AChoice, round.AAt) = (answer.Choice, Now);
            else (round.BChoice, round.BAt) = (answer.Choice, Now);
            Tick(duel);
        }, ct);

    public Task<QuizDuelDto> PlayBotAsync(Guid userId, int duelId, CancellationToken ct) =>
        MutateAsync(userId, duelId, duel =>
        {
            if (duel.Status != DuelStatus.Waiting || duel.PlayerAId != userId)
                throw AppException.Conflict("Nie czekasz już na przeciwnika.");
            if (Now < duel.CreatedAt + ScoringRules.DuelBotAfter)
                throw AppException.Conflict("Poczekaj chwilę — może ktoś dołączy.");
            duel.IsBot = true;
            Start(duel);
        }, ct);

    public Task<QuizDuelDto> CancelAsync(Guid userId, int duelId, CancellationToken ct) =>
        MutateAsync(userId, duelId, duel =>
        {
            if (duel.Status != DuelStatus.Waiting) throw AppException.Conflict("Pojedynek już się zaczął.");
            duel.Status = DuelStatus.Cancelled;
            duel.FinishedAt = Now;
        }, ct);

    private async Task<QuizDuelDto> MutateAsync(Guid userId, int duelId, Action<QuizDuel> action, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var duel = await db.QuizDuels
                       .FromSqlInterpolated($@"SELECT * FROM ""QuizDuels"" WHERE ""Id"" = {duelId} FOR UPDATE")
                       .Include(d => d.Rounds).Include(d => d.PlayerA).Include(d => d.PlayerB)
                       .AsSplitQuery()
                       .FirstOrDefaultAsync(ct)
                   ?? throw AppException.NotFound("Nie ma takiego pojedynku.");
        if (duel.PlayerAId != userId && duel.PlayerBId != userId)
            throw AppException.NotFound("Nie ma takiego pojedynku.");

        Tick(duel);
        action(duel);
        if (justFinished) await RewardAllAsync(duel, ct);

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return ToDto(duel, userId);
    }

    /// <summary>Rozlicza wszystkie rundy, których czas już minął (albo w których obaj odpowiedzieli).</summary>
    private void Tick(QuizDuel duel)
    {
        if (duel.Status == DuelStatus.Waiting && Now - duel.CreatedAt > QueueTtl)
        {
            duel.Status = DuelStatus.Cancelled;
            duel.FinishedAt = Now;
            return;
        }
        while (duel.Status == DuelStatus.Active)
        {
            var round = duel.Rounds.Single(r => r.Number == duel.CurrentRound);
            if (Now < round.OpenAt) return;
            var deadline = round.OpenAt + ScoringRules.QuizDuelAnswerTime;
            bool Seen(DateTime? at) => at is not null && at <= Now;
            var both = Seen(round.AAt) && Seen(round.BAt);
            if (!both && Now <= deadline + Grace) return;

            // Odpowiedź bota zaplanowana po terminie nie liczy się.
            if (round.BAt > deadline + Grace) (round.BChoice, round.BAt) = (null, null);
            round.ResolvedAt = both ? Max(round.AAt!.Value, round.BAt!.Value) : deadline;
            round.APoints = Score(round, round.AChoice, round.AAt);
            round.BPoints = Score(round, round.BChoice, round.BAt);
            duel.ScoreA += round.APoints;
            duel.ScoreB += round.BPoints;

            if (round.Number >= ScoringRules.QuizDuelRounds)
            {
                duel.Status = DuelStatus.Finished;
                duel.FinishedAt = Now;
                duel.WinnerId = duel.ScoreA > duel.ScoreB ? duel.PlayerAId : duel.ScoreB > duel.ScoreA ? duel.PlayerBId : null;
                justFinished = true;
                return;
            }
            NewRound(duel, round.Number + 1, round.ResolvedAt.Value + ScoringRules.QuizDuelReveal);
        }
    }

    /// <summary>Poprawna: 50 pkt + do 50 za szybkość (liniowo do końca czasu).</summary>
    private static int Score(QuizDuelRound round, int? choice, DateTime? at)
    {
        if (choice is not { } c || at is not { } t || round.Order[c] != 0) return 0;
        var limit = ScoringRules.QuizDuelAnswerTime.TotalMilliseconds;
        var left = Math.Clamp(limit - (t - round.OpenAt).TotalMilliseconds, 0, limit);
        return 50 + (int)Math.Round(50 * left / limit);
    }

    private void Start(QuizDuel duel)
    {
        duel.Status = DuelStatus.Active;
        duel.StartedAt = Now;
        NewRound(duel, 1, Now + TimeSpan.FromSeconds(3));
    }

    private void NewRound(QuizDuel duel, int number, DateTime openAt)
    {
        var used = duel.Rounds.Select(r => r.QuestionIndex).ToHashSet();
        int q;
        do q = RandomNumberGenerator.GetInt32(QuizDuelBank.Questions.Length);
        while (used.Contains(q));

        var order = new List<int> { 0, 1, 2, 3 };
        for (var i = order.Count - 1; i > 0; i--)
        {
            var j = RandomNumberGenerator.GetInt32(i + 1);
            (order[i], order[j]) = (order[j], order[i]);
        }

        var round = new QuizDuelRound { Number = number, QuestionIndex = q, Order = order, OpenAt = openAt };
        if (duel.IsBot)
        {
            // Bot: ~65% trafień, odpowiada po 2,5–9 s. Wybór zapisany z góry, ujawnia się dopiero o czasie.
            var correct = RandomNumberGenerator.GetInt32(100) < 65;
            var wrong = order.IndexOf(1 + RandomNumberGenerator.GetInt32(3));
            round.BChoice = correct ? order.IndexOf(0) : wrong;
            round.BAt = openAt + TimeSpan.FromMilliseconds(2500 + RandomNumberGenerator.GetInt32(6500));
        }
        duel.Rounds.Add(round);
        duel.CurrentRound = number;
    }

    private async Task RewardAllAsync(QuizDuel duel, CancellationToken ct)
    {
        duel.PointsA = await RewardAsync(duel, duel.PlayerA, duel.ScoreA, duel.ScoreB, ct);
        if (duel.PlayerB is not null) duel.PointsB = await RewardAsync(duel, duel.PlayerB, duel.ScoreB, duel.ScoreA, ct);
    }

    private async Task<int> RewardAsync(QuizDuel duel, AppUser user, int mine, int theirs, CancellationToken ct)
    {
        var dayStart = TimeZoneInfo.ConvertTimeToUtc(
            DateTime.SpecifyKind(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), Poland).Date, DateTimeKind.Unspecified), Poland);
        var rewardedToday = await db.QuizDuels.CountAsync(d =>
            d.Id != duel.Id && d.Status == DuelStatus.Finished && d.FinishedAt >= dayStart &&
            ((d.PlayerAId == user.Id && d.PointsA > 0) || (d.PlayerBId == user.Id && d.PointsB > 0)), ct);
        if (rewardedToday >= ScoringRules.DuelDailyRewarded) return 0;

        var (pts, label) = mine > theirs ? (ScoringRules.QuizDuelWin, "wygrany")
            : mine == theirs ? (ScoringRules.QuizDuelDraw, "remis")
            : (ScoringRules.QuizDuelLoss, "przegrany");
        points.Award(user, pts, $"Pojedynek wiedzy {mine}:{theirs} ({label})");
        return pts;
    }

    private QuizDuelDto ToDto(QuizDuel d, Guid userId)
    {
        var isA = d.PlayerAId == userId;
        var opponent = isA ? d.PlayerB : d.PlayerA;
        QuizDuelQuestionDto? question = null;
        DateTime? nextAt = null;

        if (d.Status == DuelStatus.Active)
        {
            var r = d.Rounds.Single(x => x.Number == d.CurrentRound);
            if (Now < r.OpenAt) nextAt = r.OpenAt; // pytanie jeszcze ukryte
            else
            {
                var q = QuizDuelBank.Questions[r.QuestionIndex];
                var oppAt = isA ? r.BAt : r.AAt;
                question = new QuizDuelQuestionDto(r.Number, q.Text, r.Order.Select(i => q.Options[i]).ToList(),
                    r.OpenAt, r.OpenAt + ScoringRules.QuizDuelAnswerTime,
                    isA ? r.AChoice : r.BChoice, oppAt is not null && oppAt <= Now);
            }
        }

        var revealed = d.Rounds.Where(r => r.ResolvedAt != null).OrderBy(r => r.Number).Select(r =>
        {
            var q = QuizDuelBank.Questions[r.QuestionIndex];
            return new QuizDuelRevealDto(r.Number, q.Text, r.Order.Select(i => q.Options[i]).ToList(), r.Order.IndexOf(0),
                isA ? r.AChoice : r.BChoice, isA ? r.BChoice : r.AChoice,
                isA ? r.APoints : r.BPoints, isA ? r.BPoints : r.APoints);
        }).ToList();

        // Z wyniku, nie z WinnerId — bot nie ma konta, więc jego wygrana ma WinnerId = null.
        var (mine, theirs) = isA ? (d.ScoreA, d.ScoreB) : (d.ScoreB, d.ScoreA);
        DuelResult? result = d.Status != DuelStatus.Finished ? null
            : mine > theirs ? DuelResult.Win : mine == theirs ? DuelResult.Draw : DuelResult.Loss;

        return new QuizDuelDto(d.Id, d.Status, d.IsBot ? "Profesor-Bot 🤖" : opponent?.Nick, d.IsBot,
            d.CurrentRound, ScoringRules.QuizDuelRounds, question, revealed, nextAt,
            isA ? d.ScoreA : d.ScoreB, isA ? d.ScoreB : d.ScoreA, result,
            isA ? d.PointsA : d.PointsB,
            d.Status == DuelStatus.Waiting ? d.CreatedAt + ScoringRules.DuelBotAfter : null, Now);
    }

    private static DateTime Max(DateTime a, DateTime b) => a > b ? a : b;
}
