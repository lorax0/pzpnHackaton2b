namespace Kibic.Api.Models;

/// <summary>
/// Cyfrowa sylwetka kibica wygenerowana na standzie AI (Orange). W prawdziwym wdrożeniu
/// stand zwraca model 3D (.glb z riggingiem) — tu trzymamy wymiary skanu + personalizację.
/// </summary>
public class Avatar
{
    public Guid UserId { get; set; }
    public AppUser User { get; set; } = null!;

    public required string StandName { get; set; }
    public DateTime ScannedAt { get; set; }

    // Wynik skanu
    public int HeightCm { get; set; }
    public required string Build { get; set; }
    public required string SkinTone { get; set; }
    public required string HairColor { get; set; }

    // Personalizacja (szatnia cyfrowa)
    public required string JerseyName { get; set; }
    public int JerseyNumber { get; set; }
    public bool AwayKit { get; set; }
    public bool Scarf { get; set; } = true;
    public bool FacePaint { get; set; }
    public bool Cap { get; set; }
}

/// <summary>Sesja parowania aplikacji ze standem — kod z ekranu standu ważny kilka minut.</summary>
public class StandSession
{
    public int Id { get; set; }
    public required string Code { get; set; }
    public required string StandName { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime ExpiresAt { get; set; }

    public Guid? UserId { get; set; }
    public AppUser? User { get; set; }
    public DateTime? PairedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
}
