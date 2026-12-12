using System.Buffers.Binary;
using Kibic.Api.Data;
using Kibic.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IPhotoService
{
    /// <summary>Zapisuje pikselowy portret kibica (PNG). Zwraca URL do wyświetlenia.</summary>
    Task<string> SaveAsync(Guid userId, byte[] png, CancellationToken ct);
    Task DeleteAsync(Guid userId, CancellationToken ct);
    Task<StoredObject?> OpenAsync(Guid userId, CancellationToken ct);
}

/// <summary>
/// Pikselowe portrety. Prywatność: zdjęcie z kamery jest pikselizowane w przeglądarce —
/// do serwera trafia wyłącznie mały PNG w stylu pixel-art, nigdy oryginalne zdjęcie twarzy.
/// </summary>
public class PhotoService(AppDbContext db, IObjectStorage storage, TimeProvider clock) : IPhotoService
{
    public const int MaxBytes = 256 * 1024;
    private static readonly byte[] PngSignature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

    public async Task<string> SaveAsync(Guid userId, byte[] png, CancellationToken ct)
    {
        Validate(png);
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct)
                   ?? throw AppException.NotFound("Nie ma takiego kibica.");

        var oldKey = user.PhotoKey;
        var key = $"faces/{userId:N}/{Guid.NewGuid():N}.png";
        await storage.PutAsync(key, png, "image/png", ct);

        user.PhotoKey = key;
        // Postgres trzyma mikrosekundy — przycinamy, żeby wersja w URL-u była stała.
        var now = clock.GetUtcNow().UtcDateTime;
        user.PhotoUpdatedAt = now.AddTicks(-(now.Ticks % 10));
        await db.SaveChangesAsync(ct);

        if (oldKey is not null) await storage.DeleteAsync(oldKey, ct);
        return user.PhotoUrl()!;
    }

    public async Task DeleteAsync(Guid userId, CancellationToken ct)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct)
                   ?? throw AppException.NotFound("Nie ma takiego kibica.");
        if (user.PhotoKey is not { } key) return;

        user.PhotoKey = null;
        user.PhotoUpdatedAt = null;
        await db.SaveChangesAsync(ct);
        await storage.DeleteAsync(key, ct);
    }

    public async Task<StoredObject?> OpenAsync(Guid userId, CancellationToken ct)
    {
        var key = await db.Users.Where(u => u.Id == userId).Select(u => u.PhotoKey).FirstOrDefaultAsync(ct);
        return key is null ? null : await storage.GetAsync(key, ct);
    }

    /// <summary>Tylko kwadratowy PNG 32–512 px do 256 KB — czyli pixel-art, nie zdjęcie.</summary>
    private static void Validate(byte[] png)
    {
        if (png.Length is 0 or > MaxBytes) throw AppException.BadRequest("Obrazek musi mieć do 256 KB.");
        if (png.Length < 24 || !png.AsSpan(0, 8).SequenceEqual(PngSignature))
            throw AppException.BadRequest("Wymagany obrazek PNG.");

        var width = BinaryPrimitives.ReadInt32BigEndian(png.AsSpan(16, 4));
        var height = BinaryPrimitives.ReadInt32BigEndian(png.AsSpan(20, 4));
        if (width != height || width is < 32 or > 512)
            throw AppException.BadRequest("Portret musi być kwadratem 32–512 px.");
    }
}
