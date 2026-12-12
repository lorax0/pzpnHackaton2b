using Kibic.Api.Models;
using Kibic.Api.Data;

namespace Kibic.Api.Services;

public interface IPointsService
{
    /// <summary>Dodaje XP i Zety (1:1) z wpisem w księdze. Nie zapisuje — robi to wywołujący.</summary>
    void Award(AppUser user, int points, string reason, int? matchId = null);

    /// <summary>Wydaje Zety (XP się nie zmienia — ranking nie spada po zakupie).</summary>
    void Spend(AppUser user, int zety, string reason);
}

public class PointsService(AppDbContext db) : IPointsService
{
    public void Award(AppUser user, int points, string reason, int? matchId = null)
    {
        if (points <= 0) return;

        user.Xp += points;
        user.Zety += points;
        db.PointTransactions.Add(new PointTransaction
        {
            UserId = user.Id,
            MatchId = matchId,
            Xp = points,
            Zety = points,
            Reason = reason
        });
    }

    public void Spend(AppUser user, int zety, string reason)
    {
        if (zety <= 0) return;
        if (user.Zety < zety) throw Infrastructure.AppException.Conflict("Masz za mało Zetów.");

        user.Zety -= zety;
        db.PointTransactions.Add(new PointTransaction { UserId = user.Id, Xp = 0, Zety = -zety, Reason = reason });
    }
}
