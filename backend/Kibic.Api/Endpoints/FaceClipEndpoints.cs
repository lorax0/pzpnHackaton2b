using System.Net.Http.Headers;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class FaceClipEndpoints
{
    public static IEndpointRouteBuilder MapFaceClipEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/face-clips", Published).WithTags("FaceClips").RequireUser();
        // <video src> nie wyśle nagłówków — plik wideo jest publiczny (adres zawiera losowy fragment klucza).
        app.MapGet("/api/face-clips/{id:int}/video", Video).WithTags("FaceClips");

        var admin = app.MapGroup("/api/admin/face-clips").WithTags("Admin").RequireAdminKey();
        admin.MapGet("/", All);
        admin.MapPost("/", Upload).Accepts<byte[]>("video/mp4", "video/webm", "video/quicktime");
        admin.MapPut("/{id:int}", Update);
        admin.MapDelete("/{id:int}", Delete);
        return app;
    }

    private static async Task<Ok<IReadOnlyList<FaceClipDto>>> Published(IFaceClipService clips, CancellationToken ct) =>
        TypedResults.Ok(await clips.ListAsync(includeDrafts: false, ct));

    private static async Task<Ok<IReadOnlyList<FaceClipDto>>> All(IFaceClipService clips, CancellationToken ct) =>
        TypedResults.Ok(await clips.ListAsync(includeDrafts: true, ct));

    private static async Task<Ok<FaceClipDto>> Upload(
        HttpRequest request, IFaceClipService clips, CancellationToken ct,
        string title, FaceClipKind kind, double duration, int width, int height) =>
        TypedResults.Ok(await clips.UploadAsync(request.Body, request.ContentLength, title, kind, duration, width, height, ct));

    private static async Task<Ok<FaceClipDto>> Update(int id, UpdateFaceClipRequest req, IFaceClipService clips, CancellationToken ct) =>
        TypedResults.Ok(await clips.UpdateAsync(id, req, ct));

    private static async Task<NoContent> Delete(int id, IFaceClipService clips, CancellationToken ct)
    {
        await clips.DeleteAsync(id, ct);
        return TypedResults.NoContent();
    }

    /// <summary>Strumień wideo z obsługą Range (przewijanie, Safari wymaga 206 dla wideo).</summary>
    private static async Task<IResult> Video(int id, HttpContext http, IFaceClipService clips, IObjectStorage storage, CancellationToken ct)
    {
        var clip = await clips.FindAsync(id, ct);
        var info = clip is null ? null : await storage.HeadAsync(clip.ObjectKey, ct);
        if (clip is null || info is null) return Results.NotFound();

        var res = http.Response;
        res.Headers.AcceptRanges = "bytes";
        res.Headers.CacheControl = "public, max-age=31536000, immutable";
        res.ContentType = clip.ContentType;

        long from = 0, to = info.Length - 1;
        var partial = false;
        if (RangeHeaderValue.TryParse(http.Request.Headers.Range.ToString(), out var range)
            && range.Unit == "bytes" && range.Ranges.Count == 1)
        {
            var r = range.Ranges.First();
            if (r.From is { } f)
            {
                from = f;
                to = Math.Min(r.To ?? info.Length - 1, info.Length - 1);
            }
            else if (r.To is { } suffix) // „ostatnie N bajtów”
            {
                from = Math.Max(0, info.Length - suffix);
            }
            if (from > to || from >= info.Length)
            {
                res.Headers.ContentRange = $"bytes */{info.Length}";
                return Results.StatusCode(StatusCodes.Status416RangeNotSatisfiable);
            }
            partial = true;
        }

        var obj = partial ? await storage.GetRangeAsync(clip.ObjectKey, from, to, ct) : await storage.GetAsync(clip.ObjectKey, ct);
        if (obj is null) return Results.NotFound();

        res.StatusCode = partial ? StatusCodes.Status206PartialContent : StatusCodes.Status200OK;
        if (partial) res.Headers.ContentRange = $"bytes {from}-{to}/{info.Length}";
        res.ContentLength = to - from + 1;
        await using (obj.Content)
            await obj.Content.CopyToAsync(res.Body, ct);
        return Results.Empty;
    }
}
