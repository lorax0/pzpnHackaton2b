using System.Security.Cryptography;
using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface ISettlementService
{
    /// <summary>Rozlicza wszystkie karty meczu, wybiera MVP i nalicza XP/Zety.</summary>
    Task<SettlementResultDto> SettleAsync(int matchId, CancellationToken ct);
}

public class SettlementService(AppDbContext db, IPointsService points, TimeProvider clock) : ISettlementService
{
    public async Task<SettlementResultDto> SettleAsync(int matchId, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var match = await db.Matches
            .Include(m => m.HomeTeam).Include(m => m.AwayTeam)
            .Include(m => m.Goals)
            .FirstOrDefaultAsync(m => m.Id == matchId, ct)
            ?? throw AppException.NotFound("Nie ma takiego meczu.");

        if (match.Status != MatchStatus.Finished)
            throw AppException.Conflict("Rozliczyć można tylko zakończony mecz (i tylko raz).");

        var cards = await db.MatchCards
            .Include(c => c.User)
            .Include(c => c.Predictions)
            .Include(c => c.Flashes)
            .Where(c => c.MatchId == matchId)
            .AsSplitQuery()
            .ToListAsync(ct);

        var result = new MatchResult(match);
        match.MvpPlayerId = cards
            .SelectMany(c => c.Predictions)
            .Where(p => p.Type == PredictionType.MvpVote && p.PlayerId != null)
            .GroupBy(p => p.PlayerId!.Value)
            .OrderByDescending(g => g.Count())
            .ThenBy(g => g.Min(p => p.ClientCreatedAt))
            .Select(g => (int?)g.Key)
            .FirstOrDefault();

        var now = clock.GetUtcNow().UtcDateTime;
        var label = $"{match.HomeTeam.ShortName}–{match.AwayTeam.ShortName}";
        var total = 0;

        foreach (var card in cards)
        {
            var cardPoints = 0;
            foreach (var p in card.Predictions)
            {
                p.Points = result.IsCorrect(p) ? ScoringRules.Apply(ScoringRules.BasePoints(p.Type), card.Mode) : 0;
                cardPoints += p.Points.Value;
            }

            foreach (var f in card.Flashes)
            {
                var hit = MatchCardService.FlashStateOf(f, match.Goals, now) == FlashState.Hit;
                f.Points = hit ? ScoringRules.Apply(ScoringRules.FlashGoal, card.Mode) : 0;
                cardPoints += f.Points.Value;
            }

            card.Points += cardPoints;
            card.SettledAt = now;
            points.Award(card.User, cardPoints, $"Karta meczowa {label}", match.Id);
            total += cardPoints;
        }

        // Podium meczu: nagrody od razu po meczu (zameldowani, punkty > 0; remis rozstrzyga wcześniejszy check-in).
        var prizes = 0;
        foreach (var (mode, table) in ScoringRules.MatchPrizes)
        {
            var podium = cards.Where(c => c.Mode == mode && c.CheckedInAt != null && c.Points > 0)
                .OrderByDescending(c => c.Points).ThenBy(c => c.CheckedInAt).ThenBy(c => c.Id)
                .Take(table.Length).ToList();
            for (var i = 0; i < podium.Count; i++)
            {
                db.MatchPrizes.Add(new MatchPrize
                {
                    MatchId = match.Id, UserId = podium[i].UserId, Mode = mode, Rank = i + 1,
                    Emoji = table[i].Emoji, Title = table[i].Title, Points = podium[i].Points,
                    Code = RandomNumberGenerator.GetString("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 10), CreatedAt = now
                });
                prizes++;
            }
        }

        match.Status = MatchStatus.Settled;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        var mvp = match.MvpPlayerId is { } id ? await db.Players.FindAsync([id], ct) : null;
        return new SettlementResultDto(cards.Count, total, mvp?.ToDto(), prizes);
    }

    private sealed class MatchResult(Match match)
    {
        private readonly MatchOutcome _outcome = match.HomeScore.CompareTo(match.AwayScore) switch
        {
            > 0 => MatchOutcome.Home,
            < 0 => MatchOutcome.Away,
            _ => MatchOutcome.Draw
        };

        /// <summary>Pierwszy strzelec = pierwszy gol, który nie był samobójczy. Null = brak strzelca.</summary>
        private readonly int? _firstScorer = match.Goals
            .OrderBy(g => g.Minute).ThenBy(g => g.Id)
            .FirstOrDefault(g => !g.OwnGoal)?.PlayerId;

        public bool IsCorrect(Prediction p) => p.Type switch
        {
            PredictionType.Winner => p.Outcome == _outcome,
            PredictionType.ExactScore or PredictionType.HalfTimeScore =>
                p.HomeGoals == match.HomeScore && p.AwayGoals == match.AwayScore,
            PredictionType.FirstScorer => p.PlayerId == _firstScorer,
            PredictionType.MvpVote => true, // gwarantowane punkty za aktywność
            _ => false
        };
    }
}
