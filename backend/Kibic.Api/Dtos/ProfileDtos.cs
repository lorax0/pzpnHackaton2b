using Kibic.Api.Models;

namespace Kibic.Api.Dtos;

public record PointTransactionDto(int Id, int Xp, int Zety, string Reason, int? MatchId, DateTime CreatedAt);

/// <summary>Cyfrowa pamiątka z meczu w Paszporcie Kibica.</summary>
public record SouvenirCardDto(
    int CardId,
    MatchSummaryDto Match,
    CardMode Mode,
    string? Sector,
    int Points,
    int CorrectPredictions,
    int TotalPredictions);

public record ProfileStatsDto(
    int MatchesPlayed,
    int StadiumVisits,
    int CurrentStadiumStreak,
    int BestStadiumStreak,
    int BestMatchPoints,
    int CorrectPredictions,
    int SettledPredictions,
    double Accuracy,
    /// <summary>Najdłuższa seria trafionych typów z rzędu (po rozliczeniu).</summary>
    int BestCorrectStreak,
    PlayerDto? FavouritePlayer,
    /// <summary>Procent kibiców z tej samej grupy wiekowej z mniejszą liczbą XP.</summary>
    double? AgeGroupPercentile,
    string? AgeGroup,
    /// <summary>Procent kibiców z tego samego miasta z mniejszą liczbą wizyt na stadionie.</summary>
    double? CityStadiumPercentile);

public record BadgeDto(string Code, string Emoji, string Name, string Description, bool Earned, int Progress, int Goal);

public record ProfileDto(
    UserDto User,
    string Level,
    int NextLevelXp,
    ProfileStatsDto Stats,
    IReadOnlyList<BadgeDto> Badges,
    IReadOnlyList<SouvenirCardDto> Souvenirs,
    IReadOnlyList<PointTransactionDto> RecentTransactions);
