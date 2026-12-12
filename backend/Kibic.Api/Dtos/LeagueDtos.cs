namespace Kibic.Api.Dtos;

public record LeagueDto(int Id, string Name, string InviteCode, bool IsOwner, string OwnerNick, int MemberCount, DateTime CreatedAt);

public record LeagueInviteDto(string Name, string OwnerNick, int MemberCount, bool Full, int? AlreadyMemberOf);

public record CreateLeagueRequest(string Name);

public record JoinLeagueRequest(string Code);
