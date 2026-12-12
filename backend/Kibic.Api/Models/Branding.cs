namespace Kibic.Api.Models;

/// <summary>Marka aplikacji (white-label): jedna instancja = jeden klub / liga / kadra. Jeden wiersz (Id = 1).</summary>
public class Branding
{
    public int Id { get; set; } = 1;
    public required string AppName { get; set; }
    public required string LogoEmoji { get; set; }
    public required string PrimaryColor { get; set; }
    public required string AccentColor { get; set; }
    public required string Hashtag { get; set; }
    public string? Sponsor { get; set; }
    public DateTime UpdatedAt { get; set; }
}
