namespace Kibic.Api.Models;

/// <summary>Awatar kibica: wygląd i strój ustawiane w kreatorze w aplikacji.</summary>
public class Avatar
{
    public Guid UserId { get; set; }
    public AppUser User { get; set; } = null!;

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    // Wygląd
    public required string Build { get; set; }
    public required string SkinTone { get; set; }
    public required string HairColor { get; set; }

    // Strój
    public required string JerseyName { get; set; }
    public int JerseyNumber { get; set; }
    public bool AwayKit { get; set; }
    public bool Scarf { get; set; } = true;
    public bool FacePaint { get; set; }
    public bool Cap { get; set; }
}
