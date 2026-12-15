using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IAvatarService
{
    Task<AvatarDto?> GetAsync(Guid userId, CancellationToken ct);
    /// <summary>Tworzy albo zmienia awatar; pierwsze utworzenie daje jednorazowy bonus XP.</summary>
    Task<SaveAvatarResult> SaveAsync(Guid userId, SaveAvatarRequest request, CancellationToken ct);
}

public class AvatarService(AppDbContext db, IPointsService points, TimeProvider clock) : IAvatarService
{
    public static readonly string[] Builds = ["slim", "regular", "broad"];
    public static readonly string[] SkinTones = ["#f5d0b0", "#e8b98f", "#c98e62", "#a0663f", "#6f4428"];
    public static readonly string[] HairColors = ["#1c1c1c", "#4a2f1b", "#8a5a2b", "#d9b36c", "#b0b0b0"];

    public static AvatarOptionsDto Options { get; } = new(Builds, SkinTones, HairColors);

    public async Task<AvatarDto?> GetAsync(Guid userId, CancellationToken ct)
    {
        var avatar = await db.Avatars.AsNoTracking().FirstOrDefaultAsync(a => a.UserId == userId, ct);
        return avatar is null ? null : ToDto(avatar);
    }

    public async Task<SaveAvatarResult> SaveAsync(Guid userId, SaveAvatarRequest r, CancellationToken ct)
    {
        if (!Builds.Contains(r.Build)) throw AppException.BadRequest("Nieznana budowa ciała.");
        if (!SkinTones.Contains(r.SkinTone)) throw AppException.BadRequest("Nieznany kolor skóry.");
        if (!HairColors.Contains(r.HairColor)) throw AppException.BadRequest("Nieznany kolor włosów.");
        var name = (r.JerseyName ?? "").Trim().ToUpperInvariant();
        if (name.Length is < 1 or > 12) throw AppException.BadRequest("Nazwisko na koszulce: 1–12 znaków.");
        if (r.JerseyNumber is < 1 or > 99) throw AppException.BadRequest("Numer: 1–99.");

        var avatar = await db.Avatars.FirstOrDefaultAsync(a => a.UserId == userId, ct);
        var created = avatar is null;
        if (avatar is null)
        {
            avatar = new Avatar { UserId = userId, CreatedAt = Now, Build = r.Build, SkinTone = r.SkinTone, HairColor = r.HairColor, JerseyName = name };
            db.Avatars.Add(avatar);
        }

        avatar.Build = r.Build;
        avatar.SkinTone = r.SkinTone;
        avatar.HairColor = r.HairColor;
        avatar.JerseyName = name;
        avatar.JerseyNumber = r.JerseyNumber;
        avatar.AwayKit = r.AwayKit;
        avatar.Scarf = r.Scarf;
        avatar.FacePaint = r.FacePaint;
        avatar.Cap = r.Cap;
        avatar.UpdatedAt = Now;

        var awarded = 0;
        if (created)
        {
            awarded = ScoringRules.AvatarCreated;
            points.Award(await db.Users.FirstAsync(u => u.Id == userId, ct), awarded, "Utworzenie awatara");
        }
        await db.SaveChangesAsync(ct);
        return new SaveAvatarResult(ToDto(avatar), awarded);
    }

    internal static AvatarDto ToDto(Avatar a) => new(
        a.Build, a.SkinTone, a.HairColor, a.JerseyName, a.JerseyNumber, a.AwayKit, a.Scarf, a.FacePaint, a.Cap);

    private DateTime Now => clock.GetUtcNow().UtcDateTime;
}
