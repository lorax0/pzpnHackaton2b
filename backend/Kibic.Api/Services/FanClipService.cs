using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IFanClipService
{
    /// <summary>Klip renderuje przeglądarka; serwer tylko nagradza pierwszy (jednorazowo).</summary>
    Task<FanClipResultDto> RecordedAsync(Guid userId, CancellationToken ct);
}

public class FanClipService(AppDbContext db, IPointsService points, TimeProvider clock) : IFanClipService
{
    public async Task<FanClipResultDto> RecordedAsync(Guid userId, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        // Atomowe „zajęcie” nagrody — dwa równoległe żądania nie dostaną jej podwójnie.
        var now = clock.GetUtcNow().UtcDateTime;
        var claimed = await db.Users
            .Where(u => u.Id == userId && u.FirstClipAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(u => u.FirstClipAt, now), ct);

        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct)
                   ?? throw AppException.NotFound("Nie ma takiego kibica.");
        if (claimed == 0)
        {
            await tx.CommitAsync(ct);
            return new FanClipResultDto(0, user.ToDto());
        }

        points.Award(user, ScoringRules.FanClip, "Klip „12. Zawodnik”");
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return new FanClipResultDto(ScoringRules.FanClip, user.ToDto());
    }
}
