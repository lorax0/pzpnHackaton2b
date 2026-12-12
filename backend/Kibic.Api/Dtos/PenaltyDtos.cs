namespace Kibic.Api.Dtos;

public record PenaltyShotRequest(int Zone);

public record PenaltyKickDto(int ShotZone, int KeeperZone, bool Goal);

public record PenaltyShootoutDto(
    int Id,
    IReadOnlyList<PenaltyKickDto> Kicks,
    int Goals,
    int ShotsLeft,
    bool Finished,
    int Points);

public record PenaltyStateDto(
    PenaltyShootoutDto? Current,
    /// <summary>Wynik ostatniego strzału (do animacji).</summary>
    PenaltyKickDto? LastKick,
    int PointsToday,
    int DailyCap,
    int ShootoutsToday,
    int BestGoalsToday);
