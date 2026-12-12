namespace Kibic.Api.Models;

/// <summary>Typ na żywo: "w ciągu najbliższych X minut padnie gol". Czas liczy serwer.</summary>
public class FlashPrediction
{
    public int Id { get; set; }
    public int MatchCardId { get; set; }
    public MatchCard MatchCard { get; set; } = null!;

    public DateTime PlacedAt { get; set; }
    public DateTime ExpiresAt { get; set; }

    /// <summary>Null = jeszcze nierozliczony.</summary>
    public int? Points { get; set; }
}
