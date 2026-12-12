namespace Kibic.Api.Models;

public enum DuelStatus
{
    Waiting,
    Active,
    Finished,
    Cancelled
}

/// <summary>
/// Pojedynek PvP w rzutach karnych. W każdej rundzie obaj kibice jednocześnie wybierają
/// strefę strzału i strefę obrony; serwer ujawnia ruchy dopiero, gdy oba są oddane.
/// </summary>
public class PenaltyDuel
{
    public int Id { get; set; }
    public DuelStatus Status { get; set; } = DuelStatus.Waiting;

    public Guid PlayerAId { get; set; }
    public AppUser PlayerA { get; set; } = null!;
    public Guid? PlayerBId { get; set; }
    public AppUser? PlayerB { get; set; }
    /// <summary>Przeciwnik B to bot (gdy nikt nie dołączył).</summary>
    public bool IsBot { get; set; }

    public int CurrentRound { get; set; }
    public DateTime? RoundDeadline { get; set; }
    public int ScoreA { get; set; }
    public int ScoreB { get; set; }

    /// <summary>Null przy remisie lub przed końcem.</summary>
    public Guid? WinnerId { get; set; }
    public int PointsA { get; set; }
    public int PointsB { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? FinishedAt { get; set; }

    public List<PenaltyDuelRound> Rounds { get; set; } = [];
}

public class PenaltyDuelRound
{
    public int Id { get; set; }
    public int DuelId { get; set; }
    public int Number { get; set; }

    public int? AShot { get; set; }
    public int? ADive { get; set; }
    public int? BShot { get; set; }
    public int? BDive { get; set; }

    public bool? AScored { get; set; }
    public bool? BScored { get; set; }
    public DateTime? ResolvedAt { get; set; }
}
