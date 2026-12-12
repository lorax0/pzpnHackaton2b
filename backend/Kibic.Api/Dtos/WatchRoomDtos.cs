namespace Kibic.Api.Dtos;

public record CreateWatchRoomRequest(string Name);

public record SendRoomMessageRequest(string Text);

public record WatchRoomSummaryDto(int Id, int MatchId, string Name, string Code, int MemberCount);

public record WatchRoomMemberDto(Guid UserId, string Nick, string? PhotoUrl, int Points, bool CheckedIn, bool IsOwner);

public record RoomMessageDto(long Id, Guid UserId, string Nick, string? PhotoUrl, string Text, DateTime CreatedAt);

public record WatchRoomDto(int Id, int MatchId, string Name, string Code, IReadOnlyList<WatchRoomMemberDto> Members, IReadOnlyList<RoomMessageDto> Messages);

public record WatchRoomInviteDto(int RoomId, string Name, int MatchId, string MatchTitle, string OwnerNick, int MemberCount, bool Full, bool AlreadyMember);
