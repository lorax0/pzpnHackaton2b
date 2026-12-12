using Kibic.Api.Models;

namespace Kibic.Api.Dtos;

/// <summary>
/// Pozycja twarzy w chwili T (sekundy). X, Y = środek twarzy, Size = szerokość twarzy —
/// wszystko jako ułamek szerokości/wysokości kadru (0–1), więc niezależne od rozdzielczości.
/// Visible = false: twarz poza kadrem od tej chwili.
/// </summary>
public record FaceKeyframeDto(double T, double X, double Y, double Size, double Rotation, bool Visible);

public record FaceClipDto(
    int Id,
    string Title,
    FaceClipKind Kind,
    string VideoUrl,
    double DurationSeconds,
    int Width,
    int Height,
    IReadOnlyList<FaceKeyframeDto> Keyframes,
    bool Published,
    DateTime CreatedAt);

public record UpdateFaceClipRequest(string Title, FaceClipKind Kind, IReadOnlyList<FaceKeyframeDto> Keyframes, bool Published);
