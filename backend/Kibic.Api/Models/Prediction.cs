namespace Kibic.Api.Models;

public class Prediction
{
    public int Id { get; set; }
    public int MatchCardId { get; set; }
    public MatchCard MatchCard { get; set; } = null!;

    public PredictionType Type { get; set; }

    public MatchOutcome? Outcome { get; set; }
    public int? HomeGoals { get; set; }
    public int? AwayGoals { get; set; }
    public int? PlayerId { get; set; }
    public Player? Player { get; set; }

    /// <summary>Czas oddania typu po stronie klienta (tryb offline).</summary>
    public DateTime ClientCreatedAt { get; set; }
    public DateTime ReceivedAt { get; set; } = DateTime.UtcNow;

    /// <summary>Null = jeszcze nierozliczony.</summary>
    public int? Points { get; set; }
}
