using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class AvatarEndpoints
{
    public static IEndpointRouteBuilder MapAvatarEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/avatar/options", () => TypedResults.Ok(AvatarService.Options)).WithTags("Avatar");

        var me = app.MapGroup("/api/avatar").WithTags("Avatar").RequireUser();
        me.MapGet("/", Get);
        me.MapPut("/", Save);
        return app;
    }

    private static async Task<Results<Ok<AvatarDto>, NoContent>> Get(CurrentUser me, IAvatarService avatars, CancellationToken ct) =>
        await avatars.GetAsync(me.Id, ct) is { } a ? TypedResults.Ok(a) : TypedResults.NoContent();

    private static async Task<Ok<SaveAvatarResult>> Save(SaveAvatarRequest request, CurrentUser me, IAvatarService avatars, CancellationToken ct) =>
        TypedResults.Ok(await avatars.SaveAsync(me.Id, request, ct));
}
