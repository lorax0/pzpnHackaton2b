using Kibic.Api.Models;

namespace Kibic.Api.Dtos;

public record HeadballStartRequest(HeadballDifficulty Difficulty);

public record HeadballStartDto(int MatchId, int DurationSeconds);

public record HeadballFinishRequest(int MyGoals, int BotGoals);

public record HeadballResultDto(string Result, int Points, int TodayPoints, int DailyCap);

public record HeadballSummaryDto(int TodayPoints, int DailyCap, int Played, int Wins, int Draws, int Losses);
