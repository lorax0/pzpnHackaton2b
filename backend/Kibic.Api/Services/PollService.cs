using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IPollService
{
    Task<IReadOnlyList<FanPollDto>> ListAsync(Guid? userId, bool admin, CancellationToken ct);
    Task<FanPollDto> VoteAsync(Guid userId, int pollId, int option, CancellationToken ct);
    Task<FanPollDto> CreateAsync(CreatePollRequest req, CancellationToken ct);
    Task<FanPollDto> CloseAsync(int pollId, CancellationToken ct);
    Task DeleteAsync(int pollId, CancellationToken ct);
    Task<GoalSongDto?> GoalSongAsync(CancellationToken ct);
}

public class PollService(AppDbContext db, IPointsService points, TimeProvider clock) : IPollService
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;
    private static readonly TimeSpan ShowClosedFor = TimeSpan.FromDays(14);

    public async Task<IReadOnlyList<FanPollDto>> ListAsync(Guid? userId, bool admin, CancellationToken ct)
    {
        var since = Now - ShowClosedFor;
        var polls = await db.FanPolls.AsNoTracking()
            .Where(p => admin || p.ClosesAt > since)
            .OrderByDescending(p => p.ClosesAt > Now).ThenByDescending(p => p.CreatedAt)
            .ToListAsync(ct);
        var ids = polls.Select(p => p.Id).ToList();
        var counts = await db.FanPollVotes.Where(v => ids.Contains(v.PollId))
            .GroupBy(v => new { v.PollId, v.Option }).Select(g => new { g.Key.PollId, g.Key.Option, N = g.Count() })
            .ToListAsync(ct);
        var mine = userId is { } uid
            ? await db.FanPollVotes.Where(v => v.UserId == uid && ids.Contains(v.PollId)).ToDictionaryAsync(v => v.PollId, v => v.Option, ct)
            : [];
        return polls.Select(p => ToDto(p,
            counts.Where(c => c.PollId == p.Id).ToDictionary(c => c.Option, c => c.N),
            mine.TryGetValue(p.Id, out var o) ? o : null, admin)).ToList();
    }

    public async Task<FanPollDto> VoteAsync(Guid userId, int pollId, int option, CancellationToken ct)
    {
        var poll = await db.FanPolls.FirstOrDefaultAsync(p => p.Id == pollId, ct)
                   ?? throw AppException.NotFound("Nie ma takiego głosowania.");
        if (poll.ClosesAt <= Now) throw AppException.Conflict("Głosowanie jest już zamknięte.");
        if (option < 0 || option >= poll.Options.Count) throw AppException.BadRequest("Nie ma takiej opcji.");

        db.FanPollVotes.Add(new FanPollVote { PollId = pollId, UserId = userId, Option = option, CreatedAt = Now });
        var user = await db.Users.FirstAsync(u => u.Id == userId, ct);
        points.Award(user, ScoringRules.PollVote, $"Głosowanie: {poll.Question}");
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // Unikalny indeks (PollId, UserId) — drugi głos (także równoległy) jest odrzucany razem z punktami.
            throw AppException.Conflict("Już zagłosowałeś.");
        }
        return (await ListAsync(userId, false, ct)).First(p => p.Id == pollId);
    }

    public async Task<FanPollDto> CreateAsync(CreatePollRequest req, CancellationToken ct)
    {
        var question = req.Question?.Trim() ?? "";
        var options = (req.Options ?? []).Select(o => o?.Trim() ?? "").ToList();
        if (question.Length is < 5 or > 140) throw AppException.BadRequest("Pytanie: 5–140 znaków.");
        if (options.Count is < 2 or > 6) throw AppException.BadRequest("Od 2 do 6 opcji.");
        if (options.Any(o => o.Length is < 1 or > 80)) throw AppException.BadRequest("Opcja: 1–80 znaków.");
        if (options.Distinct(StringComparer.OrdinalIgnoreCase).Count() != options.Count) throw AppException.BadRequest("Opcje muszą się różnić.");
        if (req.DurationHours is < 1 or > 24 * 30) throw AppException.BadRequest("Czas trwania: od 1 godziny do 30 dni.");

        var poll = new FanPoll { Kind = req.Kind, Question = question, Options = options, CreatedAt = Now, ClosesAt = Now.AddHours(req.DurationHours) };
        db.FanPolls.Add(poll);
        await db.SaveChangesAsync(ct);
        return ToDto(poll, [], null, true);
    }

    public async Task<FanPollDto> CloseAsync(int pollId, CancellationToken ct)
    {
        var updated = await db.FanPolls.Where(p => p.Id == pollId && p.ClosesAt > Now)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.ClosesAt, Now), ct);
        if (updated == 0 && !await db.FanPolls.AnyAsync(p => p.Id == pollId, ct)) throw AppException.NotFound("Nie ma takiego głosowania.");
        return (await ListAsync(null, true, ct)).First(p => p.Id == pollId);
    }

    public async Task DeleteAsync(int pollId, CancellationToken ct)
    {
        if (await db.FanPolls.Where(p => p.Id == pollId).ExecuteDeleteAsync(ct) == 0)
            throw AppException.NotFound("Nie ma takiego głosowania.");
    }

    /// <summary>Piosenka po golu: lider najnowszego głosowania tego typu (trwającego albo zakończonego).</summary>
    public async Task<GoalSongDto?> GoalSongAsync(CancellationToken ct)
    {
        var poll = await db.FanPolls.AsNoTracking().Where(p => p.Kind == FanPollKind.GoalSong)
            .OrderByDescending(p => p.CreatedAt).FirstOrDefaultAsync(ct);
        if (poll is null) return null;
        var top = await db.FanPollVotes.Where(v => v.PollId == poll.Id)
            .GroupBy(v => v.Option).Select(g => new { Option = g.Key, N = g.Count() })
            .OrderByDescending(g => g.N).ThenBy(g => g.Option).FirstOrDefaultAsync(ct);
        return top is null ? null : new GoalSongDto(poll.Options[top.Option], top.N, poll.ClosesAt <= Now);
    }

    private FanPollDto ToDto(FanPoll p, Dictionary<int, int> counts, int? myVote, bool admin)
    {
        var votes = p.Options.Select((_, i) => counts.GetValueOrDefault(i)).ToList();
        var total = votes.Sum();
        var open = p.ClosesAt > Now;
        var show = admin || myVote is not null || !open;
        int? leader = total == 0 ? null : votes.IndexOf(votes.Max());
        return new FanPollDto(p.Id, p.Kind, p.Question, p.Options, show ? votes : null, total, myVote, p.ClosesAt, open, show ? leader : null);
    }
}
