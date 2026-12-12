namespace Kibic.Api.Models;

public class AppUser
{
    public Guid Id { get; set; }
    public required string Nick { get; set; }

    /// <summary>Punkty rankingowe — nigdy nie maleją.</summary>
    public int Xp { get; set; }

    /// <summary>Waluta do wydawania w sklepie nagród.</summary>
    public int Zety { get; set; }

    public int? BirthYear { get; set; }

    /// <summary>Klucz pikselowego portretu w magazynie S3 (null = brak).</summary>
    public string? PhotoKey { get; set; }
    public DateTime? PhotoUpdatedAt { get; set; }

    /// <summary>Kiedy kibic nagrał pierwszy klip „12. Zawodnik” (nagroda jednorazowa).</summary>
    public DateTime? FirstClipAt { get; set; }
    public string? City { get; set; }

    /// <summary>Seria dni z rzędu z codziennym rytuałem (quiz).</summary>
    public int DailyStreak { get; set; }
    public int BestDailyStreak { get; set; }
    public DateOnly? LastDailyDate { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<MatchCard> Cards { get; set; } = [];
}
