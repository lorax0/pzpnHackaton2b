namespace Kibic.Api.Models;

/// <summary>Księga punktów — każda zmiana XP/Zetów ma swój wpis.</summary>
public class PointTransaction
{
    public int Id { get; set; }
    public Guid UserId { get; set; }
    public AppUser User { get; set; } = null!;
    public int? MatchId { get; set; }

    public int Xp { get; set; }
    public int Zety { get; set; }
    public required string Reason { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
