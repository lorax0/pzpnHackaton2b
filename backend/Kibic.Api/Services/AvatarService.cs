using System.Security.Cryptography;
using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IAvatarService
{
    Task<AvatarDto?> GetAsync(Guid userId, CancellationToken ct);
    Task<AvatarDto> CustomizeAsync(Guid userId, CustomizeAvatarRequest request, CancellationToken ct);
    Task<StandSessionDto> PairAsync(Guid userId, string code, CancellationToken ct);

    // Strona standu
    Task<StandSessionDto> CreateSessionAsync(string standName, CancellationToken ct);
    Task<StandSessionDto> GetSessionAsync(string code, CancellationToken ct);
    Task<StandSessionDto> CompleteScanAsync(string code, CancellationToken ct);
    /// <summary>Kibic sparowany z sesją standu (do zapisu portretu z kamery standu).</summary>
    Task<Guid> PairedUserAsync(string code, CancellationToken ct);
}

/// <summary>
/// Integracja ze standami AI: stand pokazuje kod, kibic paruje się z aplikacji, stand skanuje sylwetkę
/// i wysyła wynik. Tu skan jest symulowany (losowe wymiary) — kontrakt API zostaje taki sam.
/// </summary>
public class AvatarService(AppDbContext db, IPointsService points, TimeProvider clock) : IAvatarService
{
    private static readonly TimeSpan SessionTtl = TimeSpan.FromMinutes(5);
    private static readonly string[] SkinTones = ["#f5d0b0", "#e8b98f", "#c98e62", "#a0663f", "#6f4428"];
    private static readonly string[] HairColors = ["#1c1c1c", "#4a2f1b", "#8a5a2b", "#d9b36c", "#b0b0b0"];
    private static readonly string[] Builds = ["slim", "regular", "broad"];

    public async Task<AvatarDto?> GetAsync(Guid userId, CancellationToken ct)
    {
        var avatar = await db.Avatars.AsNoTracking().FirstOrDefaultAsync(a => a.UserId == userId, ct);
        return avatar is null ? null : ToDto(avatar);
    }

    public async Task<AvatarDto> CustomizeAsync(Guid userId, CustomizeAvatarRequest r, CancellationToken ct)
    {
        var avatar = await db.Avatars.FirstOrDefaultAsync(a => a.UserId == userId, ct)
                     ?? throw AppException.NotFound("Najpierw zeskanuj sylwetkę na standzie.");

        var name = (r.JerseyName ?? "").Trim().ToUpperInvariant();
        if (name.Length is < 1 or > 12) throw AppException.BadRequest("Nazwisko na koszulce: 1–12 znaków.");
        if (r.JerseyNumber is < 1 or > 99) throw AppException.BadRequest("Numer: 1–99.");

        avatar.JerseyName = name;
        avatar.JerseyNumber = r.JerseyNumber;
        avatar.AwayKit = r.AwayKit;
        avatar.Scarf = r.Scarf;
        avatar.FacePaint = r.FacePaint;
        avatar.Cap = r.Cap;
        await db.SaveChangesAsync(ct);
        return ToDto(avatar);
    }

    public async Task<StandSessionDto> PairAsync(Guid userId, string code, CancellationToken ct)
    {
        var session = await FindAsync(code, ct);
        if (session.ExpiresAt < Now) throw AppException.Conflict("Kod ze standu wygasł — odśwież ekran standu.");
        if (session.UserId is { } other && other != userId) throw AppException.Conflict("Ten stand obsługuje już innego kibica.");

        session.UserId = userId;
        session.User = await db.Users.FirstAsync(u => u.Id == userId, ct);
        session.PairedAt ??= Now;
        await db.SaveChangesAsync(ct);
        return await ToDtoAsync(session, 0, ct);
    }

    public async Task<StandSessionDto> CreateSessionAsync(string standName, CancellationToken ct)
    {
        var session = new StandSession
        {
            Code = RandomNumberGenerator.GetString("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 6),
            StandName = string.IsNullOrWhiteSpace(standName) ? "Stand Orange AI" : standName.Trim(),
            CreatedAt = Now,
            ExpiresAt = Now + SessionTtl
        };
        db.StandSessions.Add(session);
        await db.SaveChangesAsync(ct);
        return await ToDtoAsync(session, 0, ct);
    }

    public async Task<StandSessionDto> GetSessionAsync(string code, CancellationToken ct) =>
        await ToDtoAsync(await FindAsync(code, ct), 0, ct);

    public async Task<StandSessionDto> CompleteScanAsync(string code, CancellationToken ct)
    {
        var session = await FindAsync(code, ct);
        if (session.UserId is not { } userId) throw AppException.Conflict("Nikt nie sparował się ze standem.");
        if (session.CompletedAt is not null) return await ToDtoAsync(session, 0, ct);

        var user = await db.Users.FirstAsync(u => u.Id == userId, ct);
        var avatar = await db.Avatars.FirstOrDefaultAsync(a => a.UserId == userId, ct);
        var first = avatar is null;
        if (avatar is null)
        {
            avatar = new Avatar
            {
                UserId = userId,
                StandName = session.StandName,
                Build = "",
                SkinTone = "",
                HairColor = "",
                JerseyName = new string(user.Nick.Where(char.IsLetter).Take(12).ToArray()).ToUpperInvariant() is { Length: > 0 } n ? n : "KIBIC",
                JerseyNumber = 12
            };
            db.Avatars.Add(avatar);
        }

        // Symulacja wyniku skanu — prawdziwy stand przyśle model 3D i wymiary.
        avatar.StandName = session.StandName;
        avatar.ScannedAt = Now;
        avatar.HeightCm = 160 + RandomNumberGenerator.GetInt32(36);
        avatar.Build = Builds[RandomNumberGenerator.GetInt32(Builds.Length)];
        avatar.SkinTone = SkinTones[RandomNumberGenerator.GetInt32(SkinTones.Length)];
        avatar.HairColor = HairColors[RandomNumberGenerator.GetInt32(HairColors.Length)];

        var awarded = first ? ScoringRules.AvatarScan : 0;
        points.Award(user, awarded, "Skan sylwetki na standzie AI");
        session.CompletedAt = Now;
        await db.SaveChangesAsync(ct);
        return await ToDtoAsync(session, awarded, ct);
    }

    public async Task<Guid> PairedUserAsync(string code, CancellationToken ct)
    {
        var session = await FindAsync(code, ct);
        if (session.CompletedAt is not null) throw AppException.Conflict("Skan już zakończony.");
        return session.UserId ?? throw AppException.Conflict("Nikt nie sparował się ze standem.");
    }

    private async Task<StandSession> FindAsync(string code, CancellationToken ct)
    {
        var normalized = (code ?? "").Trim().ToUpperInvariant();
        return await db.StandSessions.Include(s => s.User).FirstOrDefaultAsync(s => s.Code == normalized, ct)
               ?? throw AppException.NotFound("Nieznany kod standu.");
    }

    private async Task<StandSessionDto> ToDtoAsync(StandSession s, int awarded, CancellationToken ct)
    {
        var state = s.CompletedAt is not null ? StandSessionState.Completed
            : s.UserId is not null ? StandSessionState.Paired
            : s.ExpiresAt < Now ? StandSessionState.Expired
            : StandSessionState.Waiting;
        var avatar = s.CompletedAt is not null && s.UserId is { } uid ? await GetAsync(uid, ct) : null;
        return new StandSessionDto(s.Code, s.StandName, state, s.User?.Nick, s.ExpiresAt, avatar, awarded, s.User?.PhotoUrl());
    }

    internal static AvatarDto ToDto(Avatar a) => new(
        a.StandName, a.ScannedAt, a.HeightCm, a.Build, a.SkinTone, a.HairColor,
        a.JerseyName, a.JerseyNumber, a.AwayKit, a.Scarf, a.FacePaint, a.Cap);

    private DateTime Now => clock.GetUtcNow().UtcDateTime;
}
