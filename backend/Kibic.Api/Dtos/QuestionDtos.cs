using Kibic.Api.Models;

namespace Kibic.Api.Dtos;

/// <summary>Pytanie z perspektywy kibica (albo telebimu, gdy brak kibica).</summary>
public record QuestionDto(
    int Id,
    string Text,
    IReadOnlyList<string> Options,
    QuestionAudience Audience,
    string? Sponsor,
    int Points,
    DateTime ClosesAt,
    QuestionState State,
    int? CorrectOption,
    int? MyOption,
    int? MyPoints,
    bool CanAnswer,
    string? LockReason,
    /// <summary>Procent głosów na każdą odpowiedź — widoczny po oddaniu głosu albo po zamknięciu.</summary>
    IReadOnlyList<int>? Results,
    int TotalAnswers);

public record AnswerQuestionRequest(int Option);

public record CreateQuestionRequest(
    string Text,
    IReadOnlyList<string> Options,
    QuestionAudience Audience,
    string? Sponsor,
    int Points,
    int DurationMinutes);

public record ResolveQuestionRequest(int CorrectOption);

public record AdminQuestionDto(
    int Id,
    string Text,
    IReadOnlyList<string> Options,
    QuestionAudience Audience,
    string? Sponsor,
    int Points,
    DateTime ClosesAt,
    QuestionState State,
    int? CorrectOption,
    IReadOnlyList<int> Counts,
    int TotalAnswers,
    int Winners);
