namespace Kibic.Api.Models;

/// <summary>Mecz w „Główki” (1 na 1 z botem). Rozgrywka liczy się w przeglądarce, serwer pilnuje czasu i limitów.</summary>
public class HeadballMatch
{
    public int Id { get; set; }
    public Guid UserId { get; set; }
    public AppUser User { get; set; } = null!;
    public HeadballDifficulty Difficulty { get; set; }
    public DateOnly Date { get; set; }
    public DateTime StartedAt { get; set; }
    public DateTime? FinishedAt { get; set; }
    public int? MyGoals { get; set; }
    public int? BotGoals { get; set; }
    public int Points { get; set; }
}
