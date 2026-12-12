using System.Security.Cryptography;
using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IPenaltyService
{
    Task<PenaltyStateDto> GetTodayAsync(Guid userId, CancellationToken ct);
    Task<PenaltyStateDto> ShootAsync(Guid userId, int zone, CancellationToken ct);
}

/// <summary>
/// Rzuty karne: kibic wybiera jedną z 5 stref, bramkarz (losowany na serwerze kryptograficznym RNG,
/// po otrzymaniu strzału) rzuca się w jedną z nich. Wynik zna tylko serwer — nie da się go podejrzeć w kliencie.
/// </summary>
public class PenaltyService(AppDbContext db, IPointsService points, TimeProvider clock) : IPenaltyService
{
    private static readonly TimeZoneInfo Poland = TimeZoneInfo.FindSystemTimeZoneById("Europe/Warsaw");

    public async Task<PenaltyStateDto> GetTodayAsync(Guid userId, CancellationToken ct) =>
        await StateAsync(userId, null, ct);

    public async Task<PenaltyStateDto> ShootAsync(Guid userId, int zone, CancellationToken ct)
    {
        if (zone < 0 || zone >= ScoringRules.PenaltyZones) throw AppException.BadRequest("Niepoprawna strefa.");

        var shootout = await db.PenaltyShootouts.Include(s => s.User)
            .Where(s => s.UserId == userId && s.Date == Today && s.FinishedAt == null)
            .FirstOrDefaultAsync(ct);
        if (shootout is null)
        {
            shootout = new PenaltyShootout
            {
                UserId = userId,
                Date = Today,
                User = await db.Users.FirstAsync(u => u.Id == userId, ct)
            };
            db.PenaltyShootouts.Add(shootout);
        }

        var keeper = RandomNumberGenerator.GetInt32(ScoringRules.PenaltyZones);
        var goal = keeper != zone;
        shootout.ShotZones.Add(zone);
        shootout.KeeperZones.Add(keeper);
        if (goal) shootout.Goals++;

        if (shootout.ShotZones.Count >= ScoringRules.PenaltyShots)
        {
            shootout.FinishedAt = clock.GetUtcNow().UtcDateTime;
            var earnedToday = await db.PenaltyShootouts
                .Where(s => s.UserId == userId && s.Date == Today && s.Id != shootout.Id)
                .SumAsync(s => s.Points, ct);
            shootout.Points = Math.Clamp(
                shootout.Goals * ScoringRules.PenaltyGoalPoints, 0, ScoringRules.PenaltyDailyCap - earnedToday);
            points.Award(shootout.User, shootout.Points, $"Rzuty karne {shootout.Goals}/{ScoringRules.PenaltyShots}");
        }

        await db.SaveChangesAsync(ct);
        return await StateAsync(userId, new PenaltyKickDto(zone, keeper, goal), ct, shootout);
    }

    private async Task<PenaltyStateDto> StateAsync(Guid userId, PenaltyKickDto? last, CancellationToken ct, PenaltyShootout? current = null)
    {
        var today = await db.PenaltyShootouts.AsNoTracking()
            .Where(s => s.UserId == userId && s.Date == Today)
            .ToListAsync(ct);
        current ??= today.FirstOrDefault(s => s.FinishedAt == null);

        return new PenaltyStateDto(
            current is null ? null : ToDto(current),
            last,
            today.Sum(s => s.Points),
            ScoringRules.PenaltyDailyCap,
            today.Count(s => s.FinishedAt != null),
            today.Where(s => s.FinishedAt != null).Select(s => s.Goals).DefaultIfEmpty(0).Max());
    }

    private static PenaltyShootoutDto ToDto(PenaltyShootout s) => new(
        s.Id,
        s.ShotZones.Zip(s.KeeperZones, (shot, keeper) => new PenaltyKickDto(shot, keeper, shot != keeper)).ToList(),
        s.Goals,
        ScoringRules.PenaltyShots - s.ShotZones.Count,
        s.FinishedAt is not null,
        s.Points);

    private DateOnly Today => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), Poland).DateTime);
}
