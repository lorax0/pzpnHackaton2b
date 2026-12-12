using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface ILeaderboardService
{
    Task<LeaderboardDto> ForMatchAsync(int matchId, LeaderboardMode mode, int top, Guid? me, CancellationToken ct);
    Task<LeaderboardDto> SeasonAsync(LeaderboardMode mode, int top, Guid? me, CancellationToken ct);
    /// <summary>Ranking zamkniętej grupy (liga prywatna) — sezon albo jeden mecz; członkowie z 0 pkt też są widoczni.</summary>
    Task<LeaderboardDto> ForUsersAsync(IReadOnlyCollection<Guid> userIds, LeaderboardMode mode, int? matchId, Guid me, CancellationToken ct);
}

public class LeaderboardService(AppDbContext db) : ILeaderboardService
{
    public async Task<LeaderboardDto> ForMatchAsync(int matchId, LeaderboardMode mode, int top, Guid? me, CancellationToken ct)
    {
        var rows = await FilterMode(db.MatchCards.Where(c => c.MatchId == matchId && c.Points > 0), mode)
            .OrderByDescending(c => c.Points).ThenBy(c => c.CheckedInAt).ThenBy(c => c.Id)
            .Select(c => new Row(c.UserId, c.User.Nick, c.Points, c.User.PhotoUpdatedAt))
            .ToListAsync(ct);
        var board = Build(mode, rows, top, me);
        return await WithPodiumAvatarsAsync(board, ct);
    }

    /// <summary>TOP 5 dostaje awatary — telebim pokazuje ich cieszynkę (podium + nakładka po golu).</summary>
    private async Task<LeaderboardDto> WithPodiumAvatarsAsync(LeaderboardDto board, CancellationToken ct)
    {
        var ids = board.Entries.Take(5).Select(e => e.UserId).ToList();
        var avatars = await db.Avatars.AsNoTracking().Where(a => ids.Contains(a.UserId)).ToDictionaryAsync(a => a.UserId, ct);
        return board with
        {
            Entries = board.Entries.Select(e => avatars.TryGetValue(e.UserId, out var a)
                ? e with
                {
                    Avatar = new AvatarDto(a.StandName, a.ScannedAt, a.HeightCm, a.Build, a.SkinTone, a.HairColor,
                        a.JerseyName, a.JerseyNumber, a.AwayKit, a.Scarf, a.FacePaint, a.Cap)
                }
                : e).ToList()
        };
    }

    public async Task<LeaderboardDto> SeasonAsync(LeaderboardMode mode, int top, Guid? me, CancellationToken ct)
    {
        List<Row> rows;
        if (mode == LeaderboardMode.All)
        {
            // Ranking ogólny = całe XP (karty meczowe + minigry + bonusy).
            rows = await db.Users.Where(u => u.Xp > 0)
                .OrderByDescending(u => u.Xp).ThenBy(u => u.CreatedAt)
                .Select(u => new Row(u.Id, u.Nick, u.Xp, u.PhotoUpdatedAt))
                .ToListAsync(ct);
        }
        else
        {
            rows = await FilterMode(db.MatchCards, mode)
                .GroupBy(c => new { c.UserId, c.User.Nick, c.User.PhotoUpdatedAt })
                .Select(g => new Row(g.Key.UserId, g.Key.Nick, g.Sum(c => c.Points), g.Key.PhotoUpdatedAt))
                .Where(r => r.Points > 0)
                .OrderByDescending(r => r.Points)
                .ToListAsync(ct);
        }
        return Build(mode, rows, top, me);
    }

    public async Task<LeaderboardDto> ForUsersAsync(
        IReadOnlyCollection<Guid> userIds, LeaderboardMode mode, int? matchId, Guid me, CancellationToken ct)
    {
        Dictionary<Guid, int> points;
        if (matchId is { } mid)
        {
            points = await FilterMode(db.MatchCards.Where(c => c.MatchId == mid && userIds.Contains(c.UserId)), mode)
                .ToDictionaryAsync(c => c.UserId, c => c.Points, ct);
        }
        else if (mode == LeaderboardMode.All)
        {
            points = await db.Users.Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.Xp, ct);
        }
        else
        {
            points = await FilterMode(db.MatchCards.Where(c => userIds.Contains(c.UserId)), mode)
                .GroupBy(c => c.UserId)
                .Select(g => new { g.Key, Sum = g.Sum(c => c.Points) })
                .ToDictionaryAsync(x => x.Key, x => x.Sum, ct);
        }

        var members = await db.Users.AsNoTracking().Where(u => userIds.Contains(u.Id))
            .Select(u => new { u.Id, u.Nick, u.PhotoUpdatedAt })
            .ToListAsync(ct);
        var rows = members
            .Select(u => new Row(u.Id, u.Nick, points.GetValueOrDefault(u.Id), u.PhotoUpdatedAt))
            .OrderByDescending(r => r.Points).ThenBy(r => r.Nick, StringComparer.OrdinalIgnoreCase)
            .ToList();
        return Build(mode, rows, 100, me);
    }

    private static IQueryable<MatchCard> FilterMode(IQueryable<MatchCard> q, LeaderboardMode mode) => mode switch
    {
        LeaderboardMode.Stadium => q.Where(c => c.CheckedInAt != null && c.Mode == CardMode.Stadium),
        LeaderboardMode.Couch => q.Where(c => c.Mode == CardMode.Couch),
        _ => q
    };

    private static LeaderboardDto Build(LeaderboardMode mode, List<Row> rows, int top, Guid? me)
    {
        // Ranking "olimpijski": równe punkty = to samo miejsce.
        var entries = new List<LeaderboardEntryDto>(rows.Count);
        for (var i = 0; i < rows.Count; i++)
        {
            var rank = i > 0 && rows[i].Points == rows[i - 1].Points ? entries[i - 1].Rank : i + 1;
            entries.Add(new LeaderboardEntryDto(rank, rows[i].UserId, rows[i].Nick, rows[i].Points,
                Mappings.PhotoUrl(rows[i].UserId, rows[i].PhotoAt)));
        }

        var mine = me is { } id ? entries.FirstOrDefault(e => e.UserId == id) : null;
        return new LeaderboardDto(mode, entries.Take(Math.Clamp(top, 1, 100)).ToList(), mine);
    }

    private sealed record Row(Guid UserId, string Nick, int Points, DateTime? PhotoAt);
}
