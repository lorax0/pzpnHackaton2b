namespace Kibic.Api.Models;

/// <summary>Karta meczowa kibica — jedna na kibica na mecz.</summary>
public class MatchCard
{
    public int Id { get; set; }

    public Guid UserId { get; set; }
    public AppUser User { get; set; } = null!;
    public int MatchId { get; set; }
    public Match Match { get; set; } = null!;

    public CardMode Mode { get; set; } = CardMode.Couch;
    public DateTime? CheckedInAt { get; set; }
    public string? Sector { get; set; }

    public int Points { get; set; }
    public DateTime? SettledAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<Prediction> Predictions { get; set; } = [];
    public List<FlashPrediction> Flashes { get; set; } = [];
}
