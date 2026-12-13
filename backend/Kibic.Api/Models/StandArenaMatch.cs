namespace Kibic.Api.Models;

/// <summary>
/// Mecz „Główek” na ekranie standu AI: dwóch kibiców gra na jednym urządzeniu swoimi wygenerowanymi sylwetkami.
/// Telefony tylko dołączają (QR ze standu) — rozgrywka i wynik liczą się na standzie, który uwierzytelnia się kluczem.
/// </summary>
public class StandArenaMatch
{
    public int Id { get; set; }
    public required string Code { get; set; }
    public required string StandName { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateOnly Date { get; set; }

    public Guid? Player1Id { get; set; }
    public AppUser? Player1 { get; set; }
    public Guid? Player2Id { get; set; }
    public AppUser? Player2 { get; set; }

    public DateTime? StartedAt { get; set; }
    public DateTime? FinishedAt { get; set; }
    public int? Score1 { get; set; }
    public int? Score2 { get; set; }
    public int Points1 { get; set; }
    public int Points2 { get; set; }

    /// <summary>Rewanż tych samych graczy — telefony przechodzą na nowy kod same.</summary>
    public string? NextCode { get; set; }
}
