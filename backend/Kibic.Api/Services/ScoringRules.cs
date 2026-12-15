using Kibic.Api.Models;

namespace Kibic.Api.Services;

/// <summary>Tabela punktowa z plan.md (wartości bazowe = tryb kanapowy).</summary>
public static class ScoringRules
{
    public const double StadiumMultiplier = 1.5;

    public const int CheckInCouch = 50;
    public const int CheckInStadium = 150;

    /// <summary>Jednorazowy bonus za utworzenie awatara.</summary>
    public const int AvatarCreated = 100;

    /// <summary>Pierwszy klip „12. Zawodnik” (jednorazowo).</summary>
    public const int FanClip = 50;

    /// <summary>Głos w głosowaniu kibiców (raz na głosowanie).</summary>
    public const int PollVote = 20;

    // Arena: Główki 1 na 1 dwóch kibiców na jednym ekranie
    public static readonly TimeSpan StandArenaDuration = TimeSpan.FromSeconds(60);
    public const int StandArenaRewardedPerDay = 3;
    public static int StandArenaPoints(int mine, int theirs) => mine > theirs ? 40 : mine == theirs ? 20 : 10;

    /// <summary>„Główki”: długość meczu, limit goli (sanity check) i punkty za wynik wg poziomu bota.</summary>
    public static readonly TimeSpan HeadballDuration = TimeSpan.FromSeconds(60);
    public const int HeadballMaxGoals = 25;
    public const int HeadballDailyCap = 100;

    public static int HeadballPoints(string result, HeadballDifficulty difficulty) => (result, difficulty) switch
    {
        ("Win", HeadballDifficulty.Easy) => 15,
        ("Win", HeadballDifficulty.Normal) => 30,
        ("Win", HeadballDifficulty.Hard) => 50,
        ("Draw", _) => 10,
        _ => 5
    };

    public const int FlashGoal = 60;
    public const int FlashMaxPerMatch = 3;
    public static readonly TimeSpan FlashWindow = TimeSpan.FromMinutes(10);

    /// <summary>Ile minut po oddaniu typu offline serwer jeszcze go przyjmie.</summary>
    public static readonly TimeSpan OfflineTolerance = TimeSpan.FromMinutes(15);

    public static int BasePoints(PredictionType type) => type switch
    {
        PredictionType.Winner => 50,
        PredictionType.ExactScore => 150,
        PredictionType.FirstScorer => 100,
        PredictionType.HalfTimeScore => 80,
        PredictionType.MvpVote => 30,
        _ => 0
    };

    public static int Apply(int basePoints, CardMode mode) =>
        mode == CardMode.Stadium ? (int)Math.Round(basePoints * StadiumMultiplier) : basePoints;

    public static int CheckInPoints(CardMode mode) => mode == CardMode.Stadium ? CheckInStadium : CheckInCouch;

    /// <summary>W jakiej fazie meczu dany typ można oddać.</summary>
    public static bool IsAllowedIn(PredictionType type, MatchStatus phase) => type switch
    {
        PredictionType.Winner or PredictionType.ExactScore or PredictionType.FirstScorer => phase == MatchStatus.Scheduled,
        PredictionType.HalfTimeScore => phase == MatchStatus.HalfTime,
        PredictionType.MvpVote => phase is MatchStatus.SecondHalf or MatchStatus.Finished,
        _ => false
    };

    /// <summary>Faza meczu w danej chwili, odtworzona z timestampów (potrzebne do typów offline).</summary>
    public static MatchStatus PhaseAt(Match m, DateTime at)
    {
        if (m.StartedAt is null || at < m.StartedAt) return MatchStatus.Scheduled;
        if (m.HalfTimeAt is null || at < m.HalfTimeAt) return MatchStatus.FirstHalf;
        if (m.SecondHalfAt is null || at < m.SecondHalfAt) return MatchStatus.HalfTime;
        if (m.FinishedAt is null || at < m.FinishedAt) return MatchStatus.SecondHalf;
        return MatchStatus.Finished;
    }

    public static (string Name, int MinXp, int NextXp) Level(int xp)
    {
        (string Name, int MinXp)[] levels =
        [
            ("Debiutant", 0), ("Kibic", 500), ("Bywalec", 1500), ("Weteran", 4000), ("Legenda Trybun", 10000)
        ];
        for (var i = levels.Length - 1; i >= 0; i--)
        {
            if (xp >= levels[i].MinXp)
                return (levels[i].Name, levels[i].MinXp, i + 1 < levels.Length ? levels[i + 1].MinXp : levels[i].MinXp);
        }
        return (levels[0].Name, 0, levels[1].MinXp);
    }
}
