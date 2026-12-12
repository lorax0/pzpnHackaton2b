using System.Globalization;
using System.Text.RegularExpressions;
using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IBrandingService
{
    Task<BrandingDto> GetAsync(CancellationToken ct);
    Task<BrandingDto> UpdateAsync(BrandingDto req, CancellationToken ct);
}

public partial class BrandingService(AppDbContext db, TimeProvider clock) : IBrandingService
{
    public static readonly BrandingDto Default = new("Karta Kibica", "⚽", "#e30613", "#f5c542", "#12Zawodnik", null);

    public async Task<BrandingDto> GetAsync(CancellationToken ct) =>
        await db.Brandings.AsNoTracking().Where(b => b.Id == 1)
            .Select(b => new BrandingDto(b.AppName, b.LogoEmoji, b.PrimaryColor, b.AccentColor, b.Hashtag, b.Sponsor))
            .FirstOrDefaultAsync(ct) ?? Default;

    public async Task<BrandingDto> UpdateAsync(BrandingDto req, CancellationToken ct)
    {
        var name = req.AppName?.Trim() ?? "";
        var logo = req.LogoEmoji?.Trim() ?? "";
        var hashtag = req.Hashtag?.Trim() ?? "";
        var sponsor = string.IsNullOrWhiteSpace(req.Sponsor) ? null : req.Sponsor.Trim();
        if (name.Length is < 3 or > 30) throw AppException.BadRequest("Nazwa aplikacji: 3–30 znaków.");
        if (new StringInfo(logo).LengthInTextElements != 1) throw AppException.BadRequest("Logo: jeden znak emoji.");
        if (!Hex().IsMatch(req.PrimaryColor ?? "") || !Hex().IsMatch(req.AccentColor ?? "")) throw AppException.BadRequest("Kolory w formacie #rrggbb.");
        if (!HashtagRe().IsMatch(hashtag)) throw AppException.BadRequest("Hashtag: # i 2–24 litery/cyfry.");
        if (sponsor is { Length: > 40 }) throw AppException.BadRequest("Sponsor: maks. 40 znaków.");

        var row = await db.Brandings.FirstOrDefaultAsync(b => b.Id == 1, ct);
        if (row is null)
        {
            row = new Branding { AppName = name, LogoEmoji = logo, PrimaryColor = "", AccentColor = "", Hashtag = hashtag };
            db.Brandings.Add(row);
        }
        row.AppName = name;
        row.LogoEmoji = logo;
        row.PrimaryColor = req.PrimaryColor!.ToLowerInvariant();
        row.AccentColor = req.AccentColor!.ToLowerInvariant();
        row.Hashtag = hashtag;
        row.Sponsor = sponsor;
        row.UpdatedAt = clock.GetUtcNow().UtcDateTime;
        await db.SaveChangesAsync(ct);
        return await GetAsync(ct);
    }

    [GeneratedRegex("^#[0-9a-fA-F]{6}$")]
    private static partial Regex Hex();

    [GeneratedRegex(@"^#[\p{L}\p{N}_]{2,24}$")]
    private static partial Regex HashtagRe();
}
