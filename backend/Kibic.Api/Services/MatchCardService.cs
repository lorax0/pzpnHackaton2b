using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IMatchCardService
{
    /// <summary>Zwraca kartę kibica na mecz; tworzy ją przy pierwszym wejściu.</summary>
    Task<CardDto> GetOrCreateAsync(Guid userId, int matchId, CancellationToken ct);
    Task<CheckInResultDto> CheckInAsync(Guid userId, int matchId, CheckInRequest request, CancellationToken ct);
    Task<CardDto> SubmitPredictionAsync(Guid userId, int matchId, SubmitPredictionRequest request, CancellationToken ct);
    /// <summary>"Gol w ciągu 10 minut" — tylko w trakcie gry, max 3 na mecz, okna nie mogą na siebie zachodzić.</summary>
    Task<CardDto> PlaceFlashAsync(Guid userId, int matchId, CancellationToken ct);
}

public class MatchCardService(
    AppDbContext db,
    IPointsService points,
    ITvCodeService tvCodes,
    TimeProvider clock) : IMatchCardService
{
    private const double GeofenceMeters = 300;

    public async Task<CardDto> GetOrCreateAsync(Guid userId, int matchId, CancellationToken ct)
    {
        var (card, match) = await LoadCardAsync(userId, matchId, ct);
        return ToDto(card, match);
    }

    public async Task<CheckInResultDto> CheckInAsync(Guid userId, int matchId, CheckInRequest request, CancellationToken ct)
    {
        var (card, match) = await LoadCardAsync(userId, matchId, ct);

        if (match.Status is MatchStatus.Finished or MatchStatus.Settled)
            throw AppException.Conflict("Mecz już się zakończył.");

        var mode = request.Method switch
        {
            CheckInMethod.StadiumCode when string.Equals(request.Code?.Trim(), match.StadiumCode, StringComparison.OrdinalIgnoreCase)
                => CardMode.Stadium,
            CheckInMethod.Gps when request is { Lat: { } lat, Lng: { } lng }
                                   && DistanceMeters(lat, lng, match.StadiumLat, match.StadiumLng) <= GeofenceMeters
                => CardMode.Stadium,
            CheckInMethod.TvCode when request.Code is { } code && tvCodes.Validate(match.TvSecret, code)
                => CardMode.Couch,
            CheckInMethod.Gps => throw AppException.BadRequest("Nie jesteś w pobliżu stadionu."),
            _ => throw AppException.BadRequest("Niepoprawny kod.")
        };

        var awarded = 0;
        if (card.CheckedInAt is null)
        {
            awarded = ScoringRules.CheckInPoints(mode);
            card.Mode = mode;
            card.CheckedInAt = Now;
        }
        else if (card.Mode == CardMode.Couch && mode == CardMode.Stadium)
        {
            // Przesiadka z kanapy na stadion — dopłacamy różnicę bonusu.
            awarded = ScoringRules.CheckInStadium - ScoringRules.CheckInCouch;
            card.Mode = CardMode.Stadium;
            card.CheckedInAt = Now;
        }

        if (mode == CardMode.Stadium && !string.IsNullOrWhiteSpace(request.Sector))
            card.Sector = request.Sector.Trim();

        if (awarded > 0)
        {
            card.Points += awarded;
            points.Award(card.User, awarded,
                mode == CardMode.Stadium ? "Check-in na stadionie" : "Check-in przed TV", match.Id);
        }

        await db.SaveChangesAsync(ct);
        return new CheckInResultDto(ToDto(card, match), awarded);
    }

    public async Task<CardDto> SubmitPredictionAsync(Guid userId, int matchId, SubmitPredictionRequest request, CancellationToken ct)
    {
        var (card, match) = await LoadCardAsync(userId, matchId, ct);
        var now = Now;

        if (match.Status == MatchStatus.Settled)
            throw AppException.Conflict("Mecz został już rozliczony.");

        // Typ oddany offline: liczy się czas z telefonu, o ile nie jest z przyszłości ani zbyt stary.
        var at = request.ClientCreatedAt?.ToUniversalTime() ?? now;
        if (at > now) at = now;
        if (now - at > ScoringRules.OfflineTolerance)
            throw AppException.BadRequest("Typ został oddany zbyt dawno temu, nie możemy go przyjąć.");

        if (!ScoringRules.IsAllowedIn(request.Type, ScoringRules.PhaseAt(match, at)))
            throw AppException.Conflict("To okno typowania jest zamknięte.");

        await ValidateAsync(request, match, ct);

        var prediction = card.Predictions.FirstOrDefault(p => p.Type == request.Type);
        if (prediction is null)
        {
            prediction = new Prediction { Type = request.Type };
            card.Predictions.Add(prediction);
        }

        prediction.Outcome = request.Type == PredictionType.Winner ? request.Outcome : null;
        prediction.HomeGoals = HasScore(request.Type) ? request.HomeGoals : null;
        prediction.AwayGoals = HasScore(request.Type) ? request.AwayGoals : null;
        prediction.PlayerId = HasPlayer(request.Type) ? request.PlayerId : null;
        prediction.ClientCreatedAt = at;
        prediction.ReceivedAt = now;

        await db.SaveChangesAsync(ct);

        if (prediction.PlayerId is { } pid)
            prediction.Player = await db.Players.FindAsync([pid], ct);

        return ToDto(card, match);
    }

    public async Task<CardDto> PlaceFlashAsync(Guid userId, int matchId, CancellationToken ct)
    {
        var (card, match) = await LoadCardAsync(userId, matchId, ct);
        var now = Now;

        if (match.Status is not (MatchStatus.FirstHalf or MatchStatus.SecondHalf))
            throw AppException.Conflict("Flash typy są dostępne tylko w trakcie gry.");
        if (card.Flashes.Count >= ScoringRules.FlashMaxPerMatch)
            throw AppException.Conflict($"Wykorzystałeś już {ScoringRules.FlashMaxPerMatch} flash typy w tym meczu.");
        if (card.Flashes.Any(f => f.ExpiresAt > now))
            throw AppException.Conflict("Poczekaj, aż skończy się Twój poprzedni flash typ.");

        card.Flashes.Add(new FlashPrediction { PlacedAt = now, ExpiresAt = now + ScoringRules.FlashWindow });
        await db.SaveChangesAsync(ct);
        return ToDto(card, match);
    }

    private async Task ValidateAsync(SubmitPredictionRequest r, Match match, CancellationToken ct)
    {
        switch (r.Type)
        {
            case PredictionType.Winner when r.Outcome is null:
                throw AppException.BadRequest("Wybierz 1, X albo 2.");
            case PredictionType.ExactScore or PredictionType.HalfTimeScore
                when r.HomeGoals is not (>= 0 and <= 20) || r.AwayGoals is not (>= 0 and <= 20):
                throw AppException.BadRequest("Podaj poprawny wynik.");
            case PredictionType.HalfTimeScore
                when r.HomeGoals < match.HomeScore || r.AwayGoals < match.AwayScore:
                throw AppException.BadRequest("Wynik końcowy nie może być niższy niż obecny.");
            case PredictionType.MvpVote when r.PlayerId is null:
                throw AppException.BadRequest("Wybierz zawodnika.");
        }

        if (HasPlayer(r.Type) && r.PlayerId is { } playerId)
        {
            var ok = await db.Players.AnyAsync(
                p => p.Id == playerId && (p.TeamId == match.HomeTeamId || p.TeamId == match.AwayTeamId), ct);
            if (!ok) throw AppException.BadRequest("Ten zawodnik nie gra w tym meczu.");
        }
    }

    private async Task<(MatchCard Card, Match Match)> LoadCardAsync(Guid userId, int matchId, CancellationToken ct)
    {
        var match = await db.Matches.Include(m => m.Goals).FirstOrDefaultAsync(m => m.Id == matchId, ct)
                    ?? throw AppException.NotFound("Nie ma takiego meczu.");

        var card = await db.MatchCards
            .Include(c => c.User)
            .Include(c => c.Predictions).ThenInclude(p => p.Player)
            .Include(c => c.Flashes)
            .AsSplitQuery()
            .FirstOrDefaultAsync(c => c.UserId == userId && c.MatchId == matchId, ct);

        if (card is null)
        {
            card = new MatchCard
            {
                UserId = userId,
                MatchId = matchId,
                User = await db.Users.FirstAsync(u => u.Id == userId, ct)
            };
            db.MatchCards.Add(card);
            await db.SaveChangesAsync(ct);
        }

        return (card, match);
    }

    private CardDto ToDto(MatchCard card, Match match)
    {
        var phase = match.Status;
        var now = Now;
        var flashesLeft = ScoringRules.FlashMaxPerMatch - card.Flashes.Count;
        var windows = new CardWindowsDto(
            ScoringRules.IsAllowedIn(PredictionType.Winner, phase),
            ScoringRules.IsAllowedIn(PredictionType.HalfTimeScore, phase),
            ScoringRules.IsAllowedIn(PredictionType.MvpVote, phase),
            phase is MatchStatus.FirstHalf or MatchStatus.SecondHalf && flashesLeft > 0 && card.Flashes.All(f => f.ExpiresAt <= now),
            flashesLeft);

        return new CardDto(
            card.Id, card.MatchId, card.Mode, card.CheckedInAt is not null, card.CheckedInAt, card.Sector,
            card.Points, card.SettledAt, windows,
            card.Predictions.OrderBy(p => p.Type).Select(p => p.ToDto()).ToList(),
            card.Flashes.OrderBy(f => f.PlacedAt).Select(f => new FlashDto(
                f.Id, f.PlacedAt, f.ExpiresAt, FlashStateOf(f, match.Goals, now), f.Points)).ToList());
    }

    public static FlashState FlashStateOf(FlashPrediction f, IEnumerable<MatchGoal> goals, DateTime now) =>
        goals.Any(g => g.CreatedAt >= f.PlacedAt && g.CreatedAt <= f.ExpiresAt) ? FlashState.Hit
        : f.ExpiresAt > now ? FlashState.Pending
        : FlashState.Miss;

    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    private static bool HasScore(PredictionType t) => t is PredictionType.ExactScore or PredictionType.HalfTimeScore;
    private static bool HasPlayer(PredictionType t) => t is PredictionType.FirstScorer or PredictionType.MvpVote;

    private static double DistanceMeters(double lat1, double lng1, double lat2, double lng2)
    {
        const double r = 6_371_000;
        double Rad(double d) => d * Math.PI / 180;
        var dLat = Rad(lat2 - lat1);
        var dLng = Rad(lng2 - lng1);
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
                Math.Cos(Rad(lat1)) * Math.Cos(Rad(lat2)) * Math.Sin(dLng / 2) * Math.Sin(dLng / 2);
        return 2 * r * Math.Asin(Math.Sqrt(a));
    }
}
