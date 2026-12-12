using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IHeadballService
{
    Task<HeadballSummaryDto> SummaryAsync(Guid userId, CancellationToken ct);
    Task<HeadballStartDto> StartAsync(Guid userId, HeadballDifficulty difficulty, CancellationToken ct);
    Task<HeadballResultDto> FinishAsync(Guid userId, int matchId, int myGoals, int botGoals, CancellationToken ct);
}

/// <summary>
/// „Główki”: wynik podaje klient, więc serwer ogranicza nadużycia — mecz musi trwać tyle, ile trwa naprawdę
/// (nie da się „odpalić” 100 meczów na sekundę), gole mają sensowny zakres, a punkty dzienny limit.
/// </summary>
public class HeadballService(AppDbContext db, IPointsService points, TimeProvider clock) : IHeadballService
{
    private static readonly TimeZoneInfo Poland = TimeZoneInfo.FindSystemTimeZoneById("Europe/Warsaw");
    private DateTime Now => clock.GetUtcNow().UtcDateTime;
    private DateOnly Today => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), Poland).DateTime);

    public async Task<HeadballSummaryDto> SummaryAsync(Guid userId, CancellationToken ct)
    {
        var finished = await db.HeadballMatches.AsNoTracking()
            .Where(m => m.UserId == userId && m.FinishedAt != null)
            .Select(m => new { m.Date, m.Points, m.MyGoals, m.BotGoals })
            .ToListAsync(ct);
        return new HeadballSummaryDto(
            finished.Where(m => m.Date == Today).Sum(m => m.Points),
            ScoringRules.HeadballDailyCap,
            finished.Count,
            finished.Count(m => m.MyGoals > m.BotGoals),
            finished.Count(m => m.MyGoals == m.BotGoals),
            finished.Count(m => m.MyGoals < m.BotGoals));
    }

    public async Task<HeadballStartDto> StartAsync(Guid userId, HeadballDifficulty difficulty, CancellationToken ct)
    {
        var match = new HeadballMatch { UserId = userId, Difficulty = difficulty, Date = Today, StartedAt = Now };
        db.HeadballMatches.Add(match);
        await db.SaveChangesAsync(ct);
        return new HeadballStartDto(match.Id, (int)ScoringRules.HeadballDuration.TotalSeconds);
    }

    public async Task<HeadballResultDto> FinishAsync(Guid userId, int matchId, int myGoals, int botGoals, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        // Blokada kibica serializuje zapisy jego meczów — dzienny limit nie „przecieknie” przy równoległych wynikach.
        var user = await db.Users
                       .FromSqlInterpolated($"SELECT * FROM \"Users\" WHERE \"Id\" = {userId} FOR UPDATE")
                       .FirstAsync(ct);
        var match = await db.HeadballMatches
                        .FromSqlInterpolated($"SELECT * FROM \"HeadballMatches\" WHERE \"Id\" = {matchId} FOR UPDATE")
                        .FirstOrDefaultAsync(ct);
        if (match is null || match.UserId != userId) throw AppException.NotFound("Nie ma takiego meczu.");
        if (match.FinishedAt is not null) throw AppException.Conflict("Ten mecz jest już zapisany.");
        if (myGoals is < 0 or > ScoringRules.HeadballMaxGoals || botGoals is < 0 or > ScoringRules.HeadballMaxGoals)
            throw AppException.BadRequest("Nieprawdopodobny wynik.");

        var elapsed = Now - match.StartedAt;
        if (elapsed < ScoringRules.HeadballDuration - TimeSpan.FromSeconds(3))
            throw AppException.Conflict("Mecz jeszcze trwa.");
        var expired = elapsed > TimeSpan.FromMinutes(15);

        match.FinishedAt = Now;
        match.MyGoals = myGoals;
        match.BotGoals = botGoals;

        var result = myGoals > botGoals ? "Win" : myGoals == botGoals ? "Draw" : "Loss";
        var earnedToday = await db.HeadballMatches
            .Where(m => m.UserId == userId && m.Date == match.Date && m.Id != match.Id)
            .SumAsync(m => m.Points, ct);
        match.Points = expired ? 0 : Math.Clamp(ScoringRules.HeadballPoints(result, match.Difficulty), 0,
            Math.Max(0, ScoringRules.HeadballDailyCap - earnedToday));

        if (match.Points > 0)
        {
            points.Award(user, match.Points, $"Główki {myGoals}:{botGoals}");
        }
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return new HeadballResultDto(result, match.Points, earnedToday + match.Points, ScoringRules.HeadballDailyCap);
    }
}
