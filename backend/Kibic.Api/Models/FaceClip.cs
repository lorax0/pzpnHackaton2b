namespace Kibic.Api.Models;

/// <summary>
/// Klip wgrany przez admina (cieszynka, akcja bramkowa), na który kibic „wkleja” swój pikselowy portret.
/// Pozycję twarzy w czasie admin zaznacza ręcznie (klatki kluczowe), aplikacja interpoluje między nimi.
/// </summary>
public class FaceClip
{
    public int Id { get; set; }
    public required string Title { get; set; }
    public FaceClipKind Kind { get; set; }
    public required string ObjectKey { get; set; }
    public required string ContentType { get; set; }
    public long SizeBytes { get; set; }
    public double DurationSeconds { get; set; }
    public int Width { get; set; }
    public int Height { get; set; }
    /// <summary>Klatki kluczowe twarzy (JSON) — patrz FaceKeyframeDto.</summary>
    public string KeyframesJson { get; set; } = "[]";
    public bool Published { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
