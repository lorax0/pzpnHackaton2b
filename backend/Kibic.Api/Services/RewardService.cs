using System.Security.Cryptography;
using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IRewardService
{
    Task<IReadOnlyList<RewardDto>> ListAsync(CancellationToken ct);
    Task<RedemptionDto> RedeemAsync(Guid userId, int rewardId, CancellationToken ct);
    Task<IReadOnlyList<RedemptionDto>> MyRedemptionsAsync(Guid userId, CancellationToken ct);
}

/// <summary>Sklep nagród: "spalanie" Zetów na zniżki i doświadczenia (Stadion / Kanapa).</summary>
public class RewardService(AppDbContext db, IPointsService points) : IRewardService
{
    public async Task<IReadOnlyList<RewardDto>> ListAsync(CancellationToken ct) =>
        (await db.Rewards.AsNoTracking().Where(r => r.Active)
            .OrderBy(r => r.Category).ThenBy(r => r.Cost)
            .ToListAsync(ct))
        .Select(ToDto).ToList();

    public async Task<RedemptionDto> RedeemAsync(Guid userId, int rewardId, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, ct);

        var reward = await db.Rewards.FirstOrDefaultAsync(r => r.Id == rewardId && r.Active, ct)
                     ?? throw AppException.NotFound("Nie ma takiej nagrody.");
        if (reward.Stock is <= 0) throw AppException.Conflict("Nagroda się wyczerpała.");

        var user = await db.Users.FirstAsync(u => u.Id == userId, ct);
        points.Spend(user, reward.Cost, $"Nagroda: {reward.Name}");
        if (reward.Stock is not null) reward.Stock--;

        var redemption = new RewardRedemption
        {
            UserId = userId,
            Reward = reward,
            Cost = reward.Cost,
            Code = RandomNumberGenerator.GetString("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 10)
        };
        db.RewardRedemptions.Add(redemption);

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return ToDto(redemption);
    }

    public async Task<IReadOnlyList<RedemptionDto>> MyRedemptionsAsync(Guid userId, CancellationToken ct) =>
        (await db.RewardRedemptions.AsNoTracking().Include(r => r.Reward)
            .Where(r => r.UserId == userId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync(ct))
        .Select(ToDto).ToList();

    private static RewardDto ToDto(Reward r) =>
        new(r.Id, r.Name, r.Description, r.Emoji, r.Category, r.Sponsor, r.Cost, r.Stock);

    private static RedemptionDto ToDto(RewardRedemption r) =>
        new(r.Id, ToDto(r.Reward), r.Code, r.Cost, r.CreatedAt);
}
