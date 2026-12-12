using Kibic.Api.Models;

namespace Kibic.Api.Dtos;

public record TeamDto(int Id, string Name, string ShortName, string Color);

public record PlayerDto(int Id, string Name, int Number, string Position, int TeamId);

public record GoalDto(int Id, int Minute, int TeamId, int? PlayerId, string? PlayerName, bool OwnGoal);

public record MatchSummaryDto(
    int Id,
    TeamDto Home,
    TeamDto Away,
    DateTime KickoffAt,
    string Competition,
    string StadiumName,
    MatchStatus Status,
    int HomeScore,
    int AwayScore);

public record MatchDetailsDto(
    int Id,
    TeamDto Home,
    TeamDto Away,
    DateTime KickoffAt,
    string Competition,
    string StadiumName,
    MatchStatus Status,
    int HomeScore,
    int AwayScore,
    int? HalfTimeHomeScore,
    int? HalfTimeAwayScore,
    PlayerDto? Mvp,
    IReadOnlyList<GoalDto> Goals,
    IReadOnlyList<PlayerDto> HomePlayers,
    IReadOnlyList<PlayerDto> AwayPlayers);
