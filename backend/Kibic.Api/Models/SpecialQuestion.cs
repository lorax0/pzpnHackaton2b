namespace Kibic.Api.Models;

/// <summary>
/// Pytanie specjalne publikowane na żywo przez realizatora, np. „Kto wygra konkurs w przerwie?”.
/// Może być tylko dla kibiców na stadionie i mieć sponsora („Pytanie sponsoruje …”).
/// </summary>
public class SpecialQuestion
{
    public int Id { get; set; }
    public int MatchId { get; set; }
    public Match Match { get; set; } = null!;

    public required string Text { get; set; }
    public List<string> Options { get; set; } = [];
    public QuestionAudience Audience { get; set; }
    public string? Sponsor { get; set; }
    /// <summary>Punkty bazowe (kanapa); na stadionie x1.5 jak reszta karty.</summary>
    public int Points { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime ClosesAt { get; set; }
    public int? CorrectOption { get; set; }
    public DateTime? ResolvedAt { get; set; }

    public List<SpecialAnswer> Answers { get; set; } = [];
}

public class SpecialAnswer
{
    public int Id { get; set; }
    public int QuestionId { get; set; }
    public SpecialQuestion Question { get; set; } = null!;
    public int MatchCardId { get; set; }
    public MatchCard MatchCard { get; set; } = null!;

    public int Option { get; set; }
    public DateTime AnsweredAt { get; set; }
    /// <summary>Null = pytanie jeszcze nierozstrzygnięte.</summary>
    public int? Points { get; set; }
}
