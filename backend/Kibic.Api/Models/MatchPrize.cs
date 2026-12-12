namespace Kibic.Api.Models;

/// <summary>Nagroda za podium rankingu meczu — przyznawana od razu przy rozliczeniu (osobno Stadion i Kanapa).</summary>
public class MatchPrize
{
    public int Id { get; set; }
    public int MatchId { get; set; }
    public Match Match { get; set; } = null!;
    public Guid UserId { get; set; }
    public AppUser User { get; set; } = null!;
    public CardMode Mode { get; set; }
    public int Rank { get; set; }
    public required string Title { get; set; }
    public required string Emoji { get; set; }
    public required string Code { get; set; }
    public int Points { get; set; }
    public DateTime CreatedAt { get; set; }
}
