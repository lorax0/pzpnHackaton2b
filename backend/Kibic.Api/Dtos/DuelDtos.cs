namespace Kibic.Api.Dtos;

public record DuelMoveRequest(int ShotZone, int DiveZone);

public record DuelRoundDto(int Number, int MyShot, int MyDive, int OpponentShot, int OpponentDive, bool IScored, bool OpponentScored);

public enum DuelResult
{
    Win,
    Draw,
    Loss
}

public record DuelDto(
    int Id,
    Models.DuelStatus Status,
    string? OpponentNick,
    bool OpponentIsBot,
    int Round,
    bool SuddenDeath,
    DateTime? RoundDeadline,
    bool IMoved,
    bool OpponentMoved,
    int MyScore,
    int OpponentScore,
    IReadOnlyList<DuelRoundDto> Rounds,
    DuelResult? Result,
    int PointsAwarded,
    /// <summary>Od kiedy można dobrać bota (gdy czekamy na przeciwnika).</summary>
    DateTime? BotAvailableAt);
