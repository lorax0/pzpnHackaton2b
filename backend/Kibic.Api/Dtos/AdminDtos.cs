using Kibic.Api.Models;

namespace Kibic.Api.Dtos;

public record CreateMatchRequest(
    int HomeTeamId,
    int AwayTeamId,
    DateTime KickoffAt,
    string Competition,
    string StadiumName,
    double StadiumLat,
    double StadiumLng);

public record SetStatusRequest(MatchStatus Status);

public record AddGoalRequest(int TeamId, int? PlayerId, int Minute, bool OwnGoal);

public record TvCodeDto(string Code, DateTime ValidUntil, int PeriodSeconds);

public record AdminMatchDto(MatchDetailsDto Match, string StadiumCode, int CardsCount, int CheckedInStadium, int CheckedInCouch);

public record SettlementResultDto(int CardsSettled, int PointsAwarded, PlayerDto? Mvp, int Prizes);
