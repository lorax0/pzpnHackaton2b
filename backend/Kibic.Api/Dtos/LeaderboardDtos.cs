namespace Kibic.Api.Dtos;

public enum LeaderboardMode
{
    All,
    Stadium,
    Couch
}

public record LeaderboardEntryDto(int Rank, Guid UserId, string Nick, int Points, string? PhotoUrl, AvatarDto? Avatar = null);

public record LeaderboardDto(LeaderboardMode Mode, IReadOnlyList<LeaderboardEntryDto> Entries, LeaderboardEntryDto? Me);
