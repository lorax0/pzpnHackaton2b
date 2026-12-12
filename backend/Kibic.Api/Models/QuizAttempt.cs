namespace Kibic.Api.Models;

/// <summary>Podejście do codziennego quizu "Kto to?" — jedno na kibica na dzień.</summary>
public class QuizAttempt
{
    public int Id { get; set; }
    public Guid UserId { get; set; }
    public AppUser User { get; set; } = null!;

    public DateOnly Date { get; set; }
    public int PlayerId { get; set; }
    public Player Player { get; set; } = null!;

    /// <summary>Ile podpowiedzi kibic już widzi (1–4).</summary>
    public int HintsRevealed { get; set; } = 1;
    /// <summary>Od tej chwili liczy się czas na bieżącą podpowiedź.</summary>
    public DateTime StageStartedAt { get; set; }

    public List<int> Guesses { get; set; } = [];
    public bool? Correct { get; set; }
    public int Points { get; set; }
    public DateTime? FinishedAt { get; set; }
}
