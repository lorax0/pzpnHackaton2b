using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.Net.Http.Headers;

namespace Kibic.Api.Endpoints;

public static class PhotoEndpoints
{
    public static IEndpointRouteBuilder MapPhotoEndpoints(this IEndpointRouteBuilder app)
    {
        var me = app.MapGroup("/api/me/photo").WithTags("Photo").RequireUser();
        me.MapPut("/", Upload).Accepts<byte[]>("image/png");
        me.MapDelete("/", Delete);

        app.MapGet("/api/users/{id:guid}/photo", Get).WithTags("Photo");

        // Kamera standu robi zdjęcie sparowanemu kibicowi.
        app.MapPut("/api/stands/sessions/{code}/photo", UploadFromStand)
            .Accepts<byte[]>("image/png").WithTags("Stand").RequireAdminKey();

        return app;
    }

    private static async Task<Ok<PhotoResult>> Upload(HttpRequest request, CurrentUser me, IPhotoService photos, CancellationToken ct) =>
        TypedResults.Ok(new PhotoResult(await photos.SaveAsync(me.Id, await ReadPngAsync(request, ct), ct)));

    private static async Task<NoContent> Delete(CurrentUser me, IPhotoService photos, CancellationToken ct)
    {
        await photos.DeleteAsync(me.Id, ct);
        return TypedResults.NoContent();
    }

    private static async Task<Results<FileStreamHttpResult, NotFound>> Get(Guid id, HttpContext http, IPhotoService photos, CancellationToken ct)
    {
        var file = await photos.OpenAsync(id, ct);
        if (file is null) return TypedResults.NotFound();

        // URL zawiera wersję (?v=), więc obrazek można cache'ować na długo.
        http.Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        return TypedResults.Stream(file.Content, file.ContentType,
            entityTag: file.ETag is { } etag ? new EntityTagHeaderValue(etag.StartsWith('"') ? etag : $"\"{etag}\"") : null);
    }

    private static async Task<Ok<PhotoResult>> UploadFromStand(
        string code, HttpRequest request, IAvatarService avatars, IPhotoService photos, CancellationToken ct)
    {
        var userId = await avatars.PairedUserAsync(code, ct);
        return TypedResults.Ok(new PhotoResult(await photos.SaveAsync(userId, await ReadPngAsync(request, ct), ct)));
    }

    private static async Task<byte[]> ReadPngAsync(HttpRequest request, CancellationToken ct)
    {
        if (request.ContentLength > PhotoService.MaxBytes) throw AppException.BadRequest("Obrazek musi mieć do 256 KB.");

        using var ms = new MemoryStream();
        var buffer = new byte[16 * 1024];
        int read;
        while ((read = await request.Body.ReadAsync(buffer, ct)) > 0)
        {
            ms.Write(buffer, 0, read);
            if (ms.Length > PhotoService.MaxBytes) throw AppException.BadRequest("Obrazek musi mieć do 256 KB.");
        }
        return ms.ToArray();
    }

    public record PhotoResult(string PhotoUrl);
}
