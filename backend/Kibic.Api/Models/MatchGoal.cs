namespace Kibic.Api.Models;

public class MatchGoal
{
    public int Id { get; set; }
    public int MatchId { get; set; }
    public Match Match { get; set; } = null!;

    public int Minute { get; set; }
    /// <summary>Drużyna, której zaliczono gola.</summary>
    public int TeamId { get; set; }
    public Team Team { get; set; } = null!;
    public int? PlayerId { get; set; }
    public Player? Player { get; set; }
    public bool OwnGoal { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
