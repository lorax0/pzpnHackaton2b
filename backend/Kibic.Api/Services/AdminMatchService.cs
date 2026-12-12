using System.Security.Cryptography;
using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IAdminMatchService
{
    Task<AdminMatchDto> GetAsync(int matchId, CancellationToken ct);
    Task<AdminMatchDto> CreateAsync(CreateMatchRequest request, CancellationToken ct);
    Task<AdminMatchDto> SetStatusAsync(int matchId, MatchStatus status, CancellationToken ct);
    Task<AdminMatchDto> AddGoalAsync(int matchId, AddGoalRequest request, CancellationToken ct);
    Task<AdminMatchDto> RemoveGoalAsync(int matchId, int goalId, CancellationToken ct);
    Task<TvCodeDto> GetTvCodeAsync(int matchId, CancellationToken ct);
}

public class AdminMatchService(
    AppDbContext db,
    IMatchService matches,
    ITvCodeService tvCodes,
    TimeProvider clock) : IAdminMatchService
{
    private static readonly MatchStatus[] Flow =
        [MatchStatus.Scheduled, MatchStatus.FirstHalf, MatchStatus.HalfTime, MatchStatus.SecondHalf, MatchStatus.Finished];

    public async Task<AdminMatchDto> GetAsync(int matchId, CancellationToken ct)
    {
        var match = await matches.LoadAsync(matchId, ct);
        var details = await matches.GetDetailsAsync(matchId, ct);
        var cards = await db.MatchCards.Where(c => c.MatchId == matchId)
            .GroupBy(c => new { c.Mode, CheckedIn = c.CheckedInAt != null })
            .Select(g => new { g.Key.Mode, g.Key.CheckedIn, Count = g.Count() })
            .ToListAsync(ct);

        return new AdminMatchDto(
            details,
            match.StadiumCode,
            cards.Sum(c => c.Count),
            cards.Where(c => c.CheckedIn && c.Mode == CardMode.Stadium).Sum(c => c.Count),
            cards.Where(c => c.CheckedIn && c.Mode == CardMode.Couch).Sum(c => c.Count));
    }

    public async Task<AdminMatchDto> CreateAsync(CreateMatchRequest r, CancellationToken ct)
    {
        if (r.HomeTeamId == r.AwayTeamId) throw AppException.BadRequest("Drużyna nie gra sama ze sobą.");
        var teams = await db.Teams.CountAsync(t => t.Id == r.HomeTeamId || t.Id == r.AwayTeamId, ct);
        if (teams != 2) throw AppException.BadRequest("Nieznana drużyna.");

        var match = new Match
        {
            HomeTeamId = r.HomeTeamId,
            AwayTeamId = r.AwayTeamId,
            KickoffAt = r.KickoffAt.ToUniversalTime(),
            Competition = r.Competition,
            StadiumName = r.StadiumName,
            StadiumLat = r.StadiumLat,
            StadiumLng = r.StadiumLng,
            StadiumCode = NewStadiumCode(),
            TvSecret = Convert.ToHexString(RandomNumberGenerator.GetBytes(16))
        };
        db.Matches.Add(match);
        await db.SaveChangesAsync(ct);
        return await GetAsync(match.Id, ct);
    }

    public async Task<AdminMatchDto> SetStatusAsync(int matchId, MatchStatus status, CancellationToken ct)
    {
        var match = await matches.LoadAsync(matchId, ct, tracking: true);
        var from = Array.IndexOf(Flow, match.Status);
        var to = Array.IndexOf(Flow, status);
        if (from < 0 || to != from + 1)
            throw AppException.Conflict($"Nie można przejść ze statusu {match.Status} do {status}.");

        var now = clock.GetUtcNow().UtcDateTime;
        switch (status)
        {
            case MatchStatus.FirstHalf: match.StartedAt = now; break;
            case MatchStatus.HalfTime:
                match.HalfTimeAt = now;
                match.HalfTimeHomeScore = match.HomeScore;
                match.HalfTimeAwayScore = match.AwayScore;
                break;
            case MatchStatus.SecondHalf: match.SecondHalfAt = now; break;
            case MatchStatus.Finished: match.FinishedAt = now; break;
        }
        match.Status = status;

        await db.SaveChangesAsync(ct);
        return await GetAsync(matchId, ct);
    }

    public async Task<AdminMatchDto> AddGoalAsync(int matchId, AddGoalRequest r, CancellationToken ct)
    {
        var match = await matches.LoadAsync(matchId, ct, tracking: true);
        if (match.Status is not (MatchStatus.FirstHalf or MatchStatus.SecondHalf or MatchStatus.HalfTime))
            throw AppException.Conflict("Gole można dodawać tylko w trakcie meczu.");
        if (r.TeamId != match.HomeTeamId && r.TeamId != match.AwayTeamId)
            throw AppException.BadRequest("Ta drużyna nie gra w tym meczu.");
        if (r.Minute is < 1 or > 130) throw AppException.BadRequest("Niepoprawna minuta.");

        if (r.PlayerId is { } playerId)
        {
            // Strzelec samobója gra w drużynie przeciwnej do tej, której zaliczono gola.
            var scorerTeam = r.OwnGoal ? (r.TeamId == match.HomeTeamId ? match.AwayTeamId : match.HomeTeamId) : r.TeamId;
            if (!await db.Players.AnyAsync(p => p.Id == playerId && p.TeamId == scorerTeam, ct))
                throw AppException.BadRequest("Ten zawodnik nie mógł strzelić tego gola.");
        }

        match.Goals.Add(new MatchGoal { TeamId = r.TeamId, PlayerId = r.PlayerId, Minute = r.Minute, OwnGoal = r.OwnGoal });
        RecalculateScore(match);
        await db.SaveChangesAsync(ct);
        return await GetAsync(matchId, ct);
    }

    public async Task<AdminMatchDto> RemoveGoalAsync(int matchId, int goalId, CancellationToken ct)
    {
        var match = await matches.LoadAsync(matchId, ct, tracking: true);
        if (match.Status == MatchStatus.Settled) throw AppException.Conflict("Mecz jest już rozliczony.");

        var goal = match.Goals.FirstOrDefault(g => g.Id == goalId) ?? throw AppException.NotFound("Nie ma takiego gola.");
        match.Goals.Remove(goal);
        db.MatchGoals.Remove(goal);
        RecalculateScore(match);
        await db.SaveChangesAsync(ct);
        return await GetAsync(matchId, ct);
    }

    public async Task<TvCodeDto> GetTvCodeAsync(int matchId, CancellationToken ct)
    {
        var match = await matches.LoadAsync(matchId, ct);
        var (code, validUntil) = tvCodes.Current(match.TvSecret);
        return new TvCodeDto(code, validUntil, tvCodes.PeriodSeconds);
    }

    private static void RecalculateScore(Match match)
    {
        match.HomeScore = match.Goals.Count(g => g.TeamId == match.HomeTeamId);
        match.AwayScore = match.Goals.Count(g => g.TeamId == match.AwayTeamId);
        if (match.Status == MatchStatus.HalfTime)
        {
            match.HalfTimeHomeScore = match.HomeScore;
            match.HalfTimeAwayScore = match.AwayScore;
        }
    }

    private static string NewStadiumCode() =>
        "STAD-" + RandomNumberGenerator.GetString("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 6);
}
