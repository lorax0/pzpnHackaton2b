namespace Kibic.Api.Dtos;

public record QuizHintDto(string Label, string Value);

public record QuizStateDto(
    DateOnly Date,
    bool Started,
    bool Finished,
    IReadOnlyList<QuizHintDto> Hints,
    /// <summary>Do kiedy trzeba odpowiedzieć na bieżącą podpowiedź.</summary>
    DateTime? Deadline,
    int StageSeconds,
    IReadOnlyList<string> WrongGuesses,
    bool? Correct,
    int Points,
    /// <summary>Rozwiązanie — tylko po zakończeniu.</summary>
    PlayerDto? Answer,
    string? AnswerTeam,
    int DailyStreak,
    int BestDailyStreak,
    int? StreakBonus,
    int MaxPoints);

public record QuizGuessRequest(int PlayerId);

public record QuizPlayerOptionDto(int Id, string Name, string Team);
