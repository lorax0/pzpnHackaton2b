namespace Kibic.Api.Dtos;

public record AvatarDto(
    string Build,
    string SkinTone,
    string HairColor,
    string JerseyName,
    int JerseyNumber,
    bool AwayKit,
    bool Scarf,
    bool FacePaint,
    bool Cap);

public record SaveAvatarRequest(
    string Build,
    string SkinTone,
    string HairColor,
    string JerseyName,
    int JerseyNumber,
    bool AwayKit,
    bool Scarf,
    bool FacePaint,
    bool Cap);

/// <summary>Dozwolone wartości kreatora (paleta skóry i włosów, budowa ciała).</summary>
public record AvatarOptionsDto(IReadOnlyList<string> Builds, IReadOnlyList<string> SkinTones, IReadOnlyList<string> HairColors);

public record SaveAvatarResult(AvatarDto Avatar, int AwardedXp);
