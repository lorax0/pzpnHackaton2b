namespace Kibic.Api.Dtos;

public enum StandArenaState
{
    Lobby,
    Playing,
    Finished,
    Expired
}

public record CreateStandArenaRequest(string StandName);

public record StandArenaFinishRequest(int Score1, int Score2);

public record StandArenaPlayerDto(int Slot, Guid UserId, string Nick, AvatarDto? Avatar, string? PhotoUrl, int Points);

public record StandArenaDto(
    string Code,
    string StandName,
    StandArenaState State,
    IReadOnlyList<StandArenaPlayerDto> Players,
    int DurationSeconds,
    DateTime? StartedAt,
    int? Score1,
    int? Score2,
    string? NextCode,
    int? MySlot);
