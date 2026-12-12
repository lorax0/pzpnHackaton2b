namespace Kibic.Api.Models;

/// <summary>
/// Pojedynek na wiedzę (PvP): obaj kibice dostają te same pytania w tej samej kolejności.
/// Liczy się poprawność i szybkość — czas mierzy serwer.
/// </summary>
public class QuizDuel
{
    public int Id { get; set; }
    public DuelStatus Status { get; set; } = DuelStatus.Waiting;
    public Guid PlayerAId { get; set; }
    public AppUser PlayerA { get; set; } = null!;
    public Guid? PlayerBId { get; set; }
    public AppUser? PlayerB { get; set; }
    public bool IsBot { get; set; }
    public int CurrentRound { get; set; }
    public int ScoreA { get; set; }
    public int ScoreB { get; set; }
    public Guid? WinnerId { get; set; }
    public int PointsA { get; set; }
    public int PointsB { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? FinishedAt { get; set; }
    public List<QuizDuelRound> Rounds { get; set; } = [];
}

public class QuizDuelRound
{
    public int Id { get; set; }
    public int DuelId { get; set; }
    public int Number { get; set; }
    public int QuestionIndex { get; set; }
    /// <summary>Kolejność odpowiedzi na ekranie: Order[i] = indeks w banku (0 = poprawna).</summary>
    public List<int> Order { get; set; } = [];
    public DateTime OpenAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public int? AChoice { get; set; }
    public DateTime? AAt { get; set; }
    public int? BChoice { get; set; }
    /// <summary>Dla bota zapisany z góry (w przyszłości) — widoczny dopiero, gdy nadejdzie ta chwila.</summary>
    public DateTime? BAt { get; set; }
    public int APoints { get; set; }
    public int BPoints { get; set; }
}
