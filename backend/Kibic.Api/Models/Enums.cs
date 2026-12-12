namespace Kibic.Api.Models;

public enum MatchStatus
{
    Scheduled,
    FirstHalf,
    HalfTime,
    SecondHalf,
    Finished,
    Settled
}

public enum CardMode
{
    Couch,
    Stadium
}

public enum PredictionType
{
    /// <summary>Przed meczem: 1X2.</summary>
    Winner,
    /// <summary>Przed meczem: dokładny wynik.</summary>
    ExactScore,
    /// <summary>Przed meczem: pierwszy strzelec (PlayerId null = brak gola).</summary>
    FirstScorer,
    /// <summary>W przerwie: dokładny wynik końcowy.</summary>
    HalfTimeScore,
    /// <summary>Druga połowa / po meczu: zawodnik meczu.</summary>
    MvpVote
}

public enum MatchOutcome
{
    Home,
    Draw,
    Away
}

public enum QuestionAudience
{
    /// <summary>Wszyscy zameldowani (stadion i kanapa).</summary>
    All,
    /// <summary>Tylko kibice zameldowani na stadionie.</summary>
    Stadium
}

public enum QuestionState
{
    Open,
    Closed,
    Resolved
}

public enum FaceClipKind
{
    Celebration,
    GoalAction,
    Other
}

public enum HeadballDifficulty
{
    Easy,
    Normal,
    Hard
}

public enum FanPollKind
{
    GoalSong,
    GoalOfMonth,
    Other
}
