using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class ClipEndpoints
{
    public static IEndpointRouteBuilder MapClipEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/me/clips", Recorded).WithTags("Clip").RequireUser();
        return app;
    }

    private static async Task<Ok<FanClipResultDto>> Recorded(CurrentUser me, IFanClipService clips, CancellationToken ct) =>
        TypedResults.Ok(await clips.RecordedAsync(me.Id, ct));
}
