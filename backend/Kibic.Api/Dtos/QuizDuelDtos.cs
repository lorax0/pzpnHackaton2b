using Kibic.Api.Models;

namespace Kibic.Api.Dtos;

public record QuizDuelAnswerRequest(int Round, int Choice);

public record QuizDuelQuestionDto(int Round, string Text, IReadOnlyList<string> Options, DateTime OpenAt, DateTime Deadline, int? MyChoice, bool OpponentAnswered);

public record QuizDuelRevealDto(int Round, string Text, IReadOnlyList<string> Options, int Correct, int? MyChoice, int? OpponentChoice, int MyPoints, int OpponentPoints);

public record QuizDuelDto(
    int Id,
    DuelStatus Status,
    string? OpponentNick,
    bool OpponentIsBot,
    int Round,
    int TotalRounds,
    QuizDuelQuestionDto? Question,
    IReadOnlyList<QuizDuelRevealDto> Revealed,
    /// <summary>Kiedy pojawi się następne pytanie (przerwa na pokazanie odpowiedzi).</summary>
    DateTime? NextAt,
    int MyScore,
    int OpponentScore,
    DuelResult? Result,
    int PointsAwarded,
    DateTime? BotAvailableAt,
    DateTime ServerNow);
