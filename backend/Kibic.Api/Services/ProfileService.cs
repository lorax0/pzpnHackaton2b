using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IProfileService
{
    /// <summary>Paszport Kibica: statystyki, serie, percentyle i cyfrowe pamiątki z meczów.</summary>
    Task<ProfileDto> GetAsync(Guid userId, CancellationToken ct);
}

public class ProfileService(AppDbContext db, TimeProvider clock) : IProfileService
{
    public async Task<ProfileDto> GetAsync(Guid userId, CancellationToken ct)
    {
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct)
                   ?? throw AppException.NotFound("Nie ma takiego kibica.");

        var cards = await db.MatchCards.AsNoTracking()
            .Include(c => c.Match).ThenInclude(m => m.HomeTeam)
            .Include(c => c.Match).ThenInclude(m => m.AwayTeam)
            .Include(c => c.Predictions)
            .Include(c => c.Flashes)
            .Where(c => c.UserId == userId)
            .OrderByDescending(c => c.Match.KickoffAt)
            .AsSplitQuery()
            .ToListAsync(ct);

        var transactions = await db.PointTransactions.AsNoTracking()
            .Where(t => t.UserId == userId)
            .OrderByDescending(t => t.CreatedAt).Take(20)
            .ToListAsync(ct);

        var (current, best) = await StadiumStreaksAsync(cards, ct);
        var settled = cards.SelectMany(c => c.Predictions).Where(p => p.Points != null && p.Type != PredictionType.MvpVote).ToList();
        var correct = settled.Count(p => p.Points > 0);

        var favouriteId = cards.SelectMany(c => c.Predictions)
            .Where(p => p.Type == PredictionType.FirstScorer && p.PlayerId != null)
            .GroupBy(p => p.PlayerId!.Value)
            .OrderByDescending(g => g.Sum(p => p.Points ?? 0)).ThenByDescending(g => g.Count())
            .Select(g => (int?)g.Key).FirstOrDefault();
        var favourite = favouriteId is { } fid ? await db.Players.AsNoTracking().FirstOrDefaultAsync(p => p.Id == fid, ct) : null;

        var stadiumVisits = cards.Count(c => c.Mode == CardMode.Stadium && c.CheckedInAt != null);
        var (ageGroup, agePercentile) = await AgePercentileAsync(user, ct);

        var stats = new ProfileStatsDto(
            MatchesPlayed: cards.Count(c => c.Predictions.Count > 0 || c.CheckedInAt != null),
            StadiumVisits: stadiumVisits,
            CurrentStadiumStreak: current,
            BestStadiumStreak: best,
            BestMatchPoints: cards.Select(c => c.Points).DefaultIfEmpty(0).Max(),
            CorrectPredictions: correct,
            SettledPredictions: settled.Count,
            Accuracy: settled.Count == 0 ? 0 : Math.Round(100.0 * correct / settled.Count, 1),
            BestCorrectStreak: BestCorrectStreak(cards),
            FavouritePlayer: favourite?.ToDto(),
            AgeGroupPercentile: agePercentile,
            AgeGroup: ageGroup,
            CityStadiumPercentile: await CityPercentileAsync(user, stadiumVisits, ct));

        var (level, _, next) = ScoringRules.Level(user.Xp);

        var souvenirs = cards
            .Where(c => c.Predictions.Count > 0 || c.CheckedInAt != null)
            .Select(c => new SouvenirCardDto(
                c.Id, c.Match.ToSummaryDto(), c.Mode, c.Sector, c.Points,
                c.Predictions.Count(p => p.Points > 0 && p.Type != PredictionType.MvpVote),
                c.Predictions.Count(p => p.Type != PredictionType.MvpVote)))
            .ToList();

        var badges = await BadgesAsync(user, cards, stats, ct);
        return new ProfileDto(user.ToDto(), level, next, stats, badges, souvenirs, transactions.Select(t => t.ToDto()).ToList());
    }

    /// <summary>Najdłuższa seria trafionych typów z rzędu — chronologicznie po meczach i czasie oddania typu.</summary>
    private static int BestCorrectStreak(List<MatchCard> cards)
    {
        int best = 0, run = 0;
        foreach (var p in cards.OrderBy(c => c.Match.KickoffAt)
                     .SelectMany(c => c.Predictions.Where(p => p.Points != null && p.Type != PredictionType.MvpVote).OrderBy(p => p.ClientCreatedAt)))
        {
            run = p.Points > 0 ? run + 1 : 0;
            best = Math.Max(best, run);
        }
        return best;
    }

    private static readonly TimeZoneInfo Poland = TimeZoneInfo.FindSystemTimeZoneById("Europe/Warsaw");

    private async Task<IReadOnlyList<BadgeDto>> BadgesAsync(
        AppUser user, List<MatchCard> cards, ProfileStatsDto stats, CancellationToken ct)
    {
        var predictions = cards.SelectMany(c => c.Predictions).ToList();
        bool Hit(PredictionType t) => predictions.Any(p => p.Type == t && p.Points > 0);
        var perfectCards = cards.Count(c =>
        {
            var scored = c.Predictions.Where(p => p.Type != PredictionType.MvpVote).ToList();
            return scored.Count >= 3 && scored.All(p => p.Points > 0);
        });
        var couchMatches = cards.Count(c => c.Mode == CardMode.Couch && c.CheckedInAt != null);
        // Mecz wyjazdowy kadry = Polska jest drużyną gości, a kibic zameldował się na stadionie.
        var awayTrips = cards.Count(c => c.Mode == CardMode.Stadium && c.CheckedInAt != null && c.Match.AwayTeam.ShortName == "POL");
        var nightMatches = cards.Count(c => c.CheckedInAt != null && TimeZoneInfo.ConvertTimeFromUtc(c.Match.KickoffAt, Poland).Hour is >= 21 or < 5);
        var flashHits = cards.SelectMany(c => c.Flashes).Count(f => f.Points > 0);
        var quizAces = await db.QuizAttempts.CountAsync(q => q.UserId == user.Id && q.Correct == true && q.Guesses.Count == 1, ct);
        var perfectShootouts = await db.PenaltyShootouts.CountAsync(s => s.UserId == user.Id && s.Goals == ScoringRules.PenaltyShots, ct);
        var redemptions = await db.RewardRedemptions.CountAsync(r => r.UserId == user.Id, ct);
        var specialHits = await db.SpecialAnswers.CountAsync(a => a.MatchCard.UserId == user.Id && a.Points > 0, ct);
        var hardHeadballWins = await db.HeadballMatches.CountAsync(m => m.UserId == user.Id && m.Difficulty == HeadballDifficulty.Hard && m.MyGoals > m.BotGoals, ct);
        var podiums = await db.MatchPrizes.CountAsync(p => p.UserId == user.Id, ct);
        var pollVotes = await db.FanPollVotes.CountAsync(v => v.UserId == user.Id, ct);
        var quizDuelWins = await db.QuizDuels.CountAsync(d => d.Status == DuelStatus.Finished && d.WinnerId == user.Id, ct);
        var duelWins = await db.PenaltyDuels.CountAsync(d => d.Status == DuelStatus.Finished && d.WinnerId == user.Id, ct);

        BadgeDto B(string code, string emoji, string name, string desc, int progress, int goal = 1) =>
            new(code, emoji, name, desc, progress >= goal, Math.Min(progress, goal), goal);

        return
        [
            B("debut", "🎫", "Debiut", "Wypełnij pierwszą kartę meczową.", stats.MatchesPlayed),
            B("stands", "🏟️", "Na trybunach", "Zamelduj się na stadionie.", stats.StadiumVisits),
            B("streak5", "🔥", "Seria 5", "5 meczów z rzędu na stadionie.", stats.BestStadiumStreak, 5),
            B("sofa", "🛋️", "Kanapowy weteran", "5 meczów przed TV z check-inem.", couchMatches, 5),
            B("away", "🧳", "Wyjazdowicz", "Zamelduj się na stadionie na meczu wyjazdowym kadry.", awayTrips),
            B("night", "🦉", "Nocny Marek", "Zamelduj się na mecz zaczynający się o 21:00 lub później.", nightMatches),
            B("sniper", "🎯", "Snajper", "Traf dokładny wynik meczu.", Hit(PredictionType.ExactScore) || Hit(PredictionType.HalfTimeScore) ? 1 : 0),
            B("oracle", "🔮", "Jasnowidz", "Traf pierwszego strzelca.", Hit(PredictionType.FirstScorer) ? 1 : 0),
            B("perfect", "💯", "Perfekcyjna karta", "Traf wszystkie typy w jednym meczu.", perfectCards),
            B("flash", "⚡", "Błyskawica", "Wygraj flash typ „gol w 10 minut”.", flashHits),
            B("quiz", "🧠", "Encyklopedia", "Zgadnij zawodnika dnia po 1. podpowiedzi.", quizAces),
            B("daily7", "📅", "Tydzień z kadrą", "Graj w quiz 7 dni z rzędu.", user.BestDailyStreak, 7),
            B("penalty", "🥅", "Egzekutor", "Strzel 5/5 w serii rzutów karnych.", perfectShootouts),
            B("duel", "⚔️", "Pojedynkowicz", "Wygraj 3 pojedynki karnych.", duelWins, 3),
            B("shop", "🎁", "Kolekcjoner", "Odbierz nagrodę za Zety.", redemptions),
            B("special", "❓", "Ekspert trybun", "Trafnie odpowiedz na 3 pytania specjalne.", specialHits, 3),
            B("podium", "🥇", "Na podium", "Stań na podium rankingu meczu i odbierz nagrodę.", podiums),
            B("voter", "🗳️", "Głos trybun", "Zagłosuj w 3 głosowaniach kibiców.", pollVotes, 3),
            B("quizduel", "🎓", "Profesor futbolu", "Wygraj 3 pojedynki wiedzy o kadrze.", quizDuelWins, 3),
            B("headball", "🗣️", "Główkarz", "Wygraj w „Główki” z botem na poziomie trudnym.", hardHeadballWins),
            B("clip", "🎬", "12. Zawodnik", "Nagraj klip z cieszynką.", user.FirstClipAt is null ? 0 : 1),
            B("legend", "👑", "Legenda Trybun", "Zdobądź 10 000 XP.", user.Xp, 10000)
        ];
    }

    /// <summary>Seria = kolejne zakończone mecze (chronologicznie), na których kibic był na stadionie.</summary>
    private async Task<(int Current, int Best)> StadiumStreaksAsync(List<MatchCard> cards, CancellationToken ct)
    {
        var finished = await db.Matches.AsNoTracking()
            .Where(m => m.Status == MatchStatus.Finished || m.Status == MatchStatus.Settled)
            .OrderBy(m => m.KickoffAt).Select(m => m.Id)
            .ToListAsync(ct);
        var attended = cards.Where(c => c.Mode == CardMode.Stadium && c.CheckedInAt != null)
            .Select(c => c.MatchId).ToHashSet();

        int run = 0, best = 0;
        foreach (var id in finished)
        {
            run = attended.Contains(id) ? run + 1 : 0;
            best = Math.Max(best, run);
        }
        return (run, best);
    }

    private async Task<(string? Group, double? Percentile)> AgePercentileAsync(AppUser user, CancellationToken ct)
    {
        if (user.BirthYear is not { } by) return (null, null);

        var age = clock.GetUtcNow().Year - by;
        var (label, min, max) = age switch
        {
            < 18 => ("do 17 lat", 0, 17),
            <= 24 => ("18–24 lata", 18, 24),
            <= 34 => ("25–34 lata", 25, 34),
            <= 44 => ("35–44 lata", 35, 44),
            <= 54 => ("45–54 lata", 45, 54),
            _ => ("55+ lat", 55, 200)
        };
        var year = clock.GetUtcNow().Year;
        var group = db.Users.Where(u => u.BirthYear != null && year - u.BirthYear >= min && year - u.BirthYear <= max);
        return (label, await PercentileAsync(group.Select(u => u.Xp), user.Xp, ct));
    }

    private async Task<double?> CityPercentileAsync(AppUser user, int myVisits, CancellationToken ct)
    {
        if (user.City is null) return null;

        var visits = db.Users.Where(u => u.City != null && u.City.ToLower() == user.City.ToLower())
            .Select(u => u.Cards.Count(c => c.Mode == CardMode.Stadium && c.CheckedInAt != null));
        return await PercentileAsync(visits, myVisits, ct);
    }

    /// <summary>Jaki procent grupy ma wynik niższy niż mój.</summary>
    private static async Task<double?> PercentileAsync(IQueryable<int> values, int mine, CancellationToken ct)
    {
        var total = await values.CountAsync(ct);
        if (total <= 1) return null;
        var lower = await values.CountAsync(v => v < mine, ct);
        return Math.Round(100.0 * lower / (total - 1), 1);
    }
}
