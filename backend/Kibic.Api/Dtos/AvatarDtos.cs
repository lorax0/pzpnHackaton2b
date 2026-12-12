namespace Kibic.Api.Dtos;

public record AvatarDto(
    string StandName,
    DateTime ScannedAt,
    int HeightCm,
    string Build,
    string SkinTone,
    string HairColor,
    string JerseyName,
    int JerseyNumber,
    bool AwayKit,
    bool Scarf,
    bool FacePaint,
    bool Cap);

public record CustomizeAvatarRequest(string JerseyName, int JerseyNumber, bool AwayKit, bool Scarf, bool FacePaint, bool Cap);

public record PairStandRequest(string Code);

public record CreateStandSessionRequest(string StandName);

public enum StandSessionState
{
    Waiting,
    Paired,
    Completed,
    Expired
}

public record StandSessionDto(string Code, string StandName, StandSessionState State, string? Nick, DateTime ExpiresAt, AvatarDto? Avatar, int AwardedXp, string? PhotoUrl);
