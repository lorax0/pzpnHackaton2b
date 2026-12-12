using Kibic.Api.Models;

namespace Kibic.Api.Dtos;

public record PredictionDto(
    int Id,
    PredictionType Type,
    MatchOutcome? Outcome,
    int? HomeGoals,
    int? AwayGoals,
    int? PlayerId,
    string? PlayerName,
    int? Points,
    DateTime ClientCreatedAt);

/// <summary>Które sekcje karty są w tej chwili otwarte.</summary>
public record CardWindowsDto(bool PreMatch, bool HalfTime, bool MvpVote, bool Flash, int FlashesLeft);

public enum FlashState
{
    /// <summary>Okno trwa, gola jeszcze nie było.</summary>
    Pending,
    /// <summary>Gol padł w oknie (punkty po rozliczeniu meczu).</summary>
    Hit,
    /// <summary>Okno minęło bez gola.</summary>
    Miss
}

public record FlashDto(int Id, DateTime PlacedAt, DateTime ExpiresAt, FlashState State, int? Points);

public record CardDto(
    int Id,
    int MatchId,
    CardMode Mode,
    bool CheckedIn,
    DateTime? CheckedInAt,
    string? Sector,
    int Points,
    DateTime? SettledAt,
    CardWindowsDto Windows,
    IReadOnlyList<PredictionDto> Predictions,
    IReadOnlyList<FlashDto> Flashes);

public record SubmitPredictionRequest(
    PredictionType Type,
    MatchOutcome? Outcome,
    int? HomeGoals,
    int? AwayGoals,
    int? PlayerId,
    DateTime? ClientCreatedAt);

public enum CheckInMethod
{
    /// <summary>Kod z biletu / bramki stadionu.</summary>
    StadiumCode,
    /// <summary>Geofencing: 300 m od stadionu.</summary>
    Gps,
    /// <summary>Rotujący kod z transmisji TV.</summary>
    TvCode
}

public record CheckInRequest(CheckInMethod Method, string? Code, double? Lat, double? Lng, string? Sector);

public record CheckInResultDto(CardDto Card, int AwardedXp);
