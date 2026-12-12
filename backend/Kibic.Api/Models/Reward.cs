namespace Kibic.Api.Models;

public enum RewardCategory
{
    /// <summary>Do odbioru na stadionie (catering, VIP, murawa).</summary>
    Stadium,
    /// <summary>Do wykorzystania w domu / online (e-sklep, pakiety, delivery).</summary>
    Couch
}

public class Reward
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public required string Description { get; set; }
    public required string Emoji { get; set; }
    public RewardCategory Category { get; set; }
    public string? Sponsor { get; set; }

    /// <summary>Cena w Zetach.</summary>
    public int Cost { get; set; }
    /// <summary>Null = bez limitu.</summary>
    public int? Stock { get; set; }
    public bool Active { get; set; } = true;
}

public class RewardRedemption
{
    public int Id { get; set; }
    public Guid UserId { get; set; }
    public AppUser User { get; set; } = null!;
    public int RewardId { get; set; }
    public Reward Reward { get; set; } = null!;

    public required string Code { get; set; }
    public int Cost { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
