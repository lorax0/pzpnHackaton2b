using System.Text.Json;
using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IFaceClipService
{
    Task<IReadOnlyList<FaceClipDto>> ListAsync(bool includeDrafts, CancellationToken ct);
    Task<FaceClipDto> UploadAsync(Stream body, long? length, string title, FaceClipKind kind, double duration, int width, int height, CancellationToken ct);
    Task<FaceClipDto> UpdateAsync(int id, UpdateFaceClipRequest request, CancellationToken ct);
    Task DeleteAsync(int id, CancellationToken ct);
    Task<FaceClip?> FindAsync(int id, CancellationToken ct);
}

public class FaceClipService(AppDbContext db, IObjectStorage storage, TimeProvider clock) : IFaceClipService
{
    public const long MaxBytes = 25 * 1024 * 1024;
    public const double MaxSeconds = 20;
    public const int MaxKeyframes = 300;
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task<IReadOnlyList<FaceClipDto>> ListAsync(bool includeDrafts, CancellationToken ct)
    {
        var clips = await db.FaceClips.AsNoTracking()
            .Where(c => includeDrafts || c.Published)
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync(ct);
        return clips.Select(ToDto).ToList();
    }

    public async Task<FaceClipDto> UploadAsync(
        Stream body, long? length, string title, FaceClipKind kind, double duration, int width, int height, CancellationToken ct)
    {
        title = (title ?? "").Trim();
        if (title.Length is < 3 or > 60) throw AppException.BadRequest("Tytuł: 3–60 znaków.");
        if (length > MaxBytes) throw AppException.BadRequest("Plik może mieć maks. 25 MB.");
        if (duration is <= 0 or > MaxSeconds) throw AppException.BadRequest($"Klip może trwać maks. {MaxSeconds:0} s.");
        if (width is < 64 or > 4096 || height is < 64 or > 4096) throw AppException.BadRequest("Nieprawidłowe wymiary wideo.");

        // Do pamięci (maks. 25 MB) — rozpoznajemy format po sygnaturze, nie po nagłówku od klienta.
        using var ms = new MemoryStream();
        var buffer = new byte[64 * 1024];
        int read;
        while ((read = await body.ReadAsync(buffer, ct)) > 0)
        {
            ms.Write(buffer, 0, read);
            if (ms.Length > MaxBytes) throw AppException.BadRequest("Plik może mieć maks. 25 MB.");
        }
        var contentType = Sniff(ms.GetBuffer().AsSpan(0, (int)Math.Min(ms.Length, 16)))
                          ?? throw AppException.BadRequest("Obsługujemy wideo MP4, MOV i WebM (GIF zamień na wideo w edytorze).");

        var ext = contentType == "video/webm" ? "webm" : "mp4";
        var key = $"clips/{Guid.NewGuid():N}.{ext}";
        ms.Position = 0;
        await storage.PutStreamAsync(key, ms, contentType, ct);

        var now = clock.GetUtcNow().UtcDateTime;
        var clip = new FaceClip
        {
            Title = title, Kind = kind, ObjectKey = key, ContentType = contentType, SizeBytes = ms.Length,
            DurationSeconds = Math.Round(duration, 3), Width = width, Height = height, CreatedAt = now, UpdatedAt = now
        };
        db.FaceClips.Add(clip);
        await db.SaveChangesAsync(ct);
        return ToDto(clip);
    }

    public async Task<FaceClipDto> UpdateAsync(int id, UpdateFaceClipRequest r, CancellationToken ct)
    {
        var clip = await db.FaceClips.FirstOrDefaultAsync(c => c.Id == id, ct) ?? throw AppException.NotFound("Nie ma takiego klipu.");
        var title = (r.Title ?? "").Trim();
        if (title.Length is < 3 or > 60) throw AppException.BadRequest("Tytuł: 3–60 znaków.");

        var keyframes = (r.Keyframes ?? []).OrderBy(k => k.T).ToList();
        if (keyframes.Count > MaxKeyframes) throw AppException.BadRequest($"Maks. {MaxKeyframes} klatek kluczowych.");
        foreach (var k in keyframes)
        {
            if (k.T < 0 || k.T > clip.DurationSeconds + 0.5 || k.X is < -0.5 or > 1.5 || k.Y is < -0.5 or > 1.5
                || k.Size is <= 0 or > 1.5 || k.Rotation is < -180 or > 180
                || double.IsNaN(k.T + k.X + k.Y + k.Size + k.Rotation))
                throw AppException.BadRequest("Nieprawidłowa klatka kluczowa.");
        }
        if (r.Published && !keyframes.Any(k => k.Visible))
            throw AppException.BadRequest("Zaznacz twarz na co najmniej jednej klatce, zanim opublikujesz klip.");

        clip.Title = title;
        clip.Kind = r.Kind;
        clip.KeyframesJson = JsonSerializer.Serialize(keyframes, Json);
        clip.Published = r.Published;
        clip.UpdatedAt = clock.GetUtcNow().UtcDateTime;
        await db.SaveChangesAsync(ct);
        return ToDto(clip);
    }

    public async Task DeleteAsync(int id, CancellationToken ct)
    {
        var clip = await db.FaceClips.FirstOrDefaultAsync(c => c.Id == id, ct) ?? throw AppException.NotFound("Nie ma takiego klipu.");
        db.FaceClips.Remove(clip);
        await db.SaveChangesAsync(ct);
        await storage.DeleteAsync(clip.ObjectKey, ct);
    }

    public Task<FaceClip?> FindAsync(int id, CancellationToken ct) =>
        db.FaceClips.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id, ct);

    private static FaceClipDto ToDto(FaceClip c) => new(
        c.Id, c.Title, c.Kind, $"/api/face-clips/{c.Id}/video?v={Path.GetFileNameWithoutExtension(c.ObjectKey)[..8]}",
        c.DurationSeconds, c.Width, c.Height,
        JsonSerializer.Deserialize<List<FaceKeyframeDto>>(c.KeyframesJson, Json) ?? [],
        c.Published, c.CreatedAt);

    private static string? Sniff(ReadOnlySpan<byte> head)
    {
        if (head.Length >= 4 && head[0] == 0x1A && head[1] == 0x45 && head[2] == 0xDF && head[3] == 0xA3) return "video/webm";
        if (head.Length >= 12 && head[4] == (byte)'f' && head[5] == (byte)'t' && head[6] == (byte)'y' && head[7] == (byte)'p')
            return head[8] == (byte)'q' && head[9] == (byte)'t' ? "video/quicktime" : "video/mp4";
        return null;
    }
}
