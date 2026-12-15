using Kibic.Api.Data;
using Kibic.Api.Models;

namespace Kibic.Api.Services;

public interface IPointsService
{
    /// <summary>Dodaje XP z wpisem w księdze. Nie zapisuje — robi to wywołujący.</summary>
    void Award(AppUser user, int points, string reason, int? matchId = null);
}

public class PointsService(AppDbContext db) : IPointsService
{
    public void Award(AppUser user, int points, string reason, int? matchId = null)
    {
        if (points <= 0) return;

        user.Xp += points;
        db.PointTransactions.Add(new PointTransaction
        {
            UserId = user.Id,
            MatchId = matchId,
            Xp = points,
            Reason = reason
        });
    }
}
