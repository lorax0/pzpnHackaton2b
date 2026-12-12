using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class AvatarEndpoints
{
    public static IEndpointRouteBuilder MapAvatarEndpoints(this IEndpointRouteBuilder app)
    {
        var me = app.MapGroup("/api/avatar").WithTags("Avatar").RequireUser();
        me.MapGet("/", Get);
        me.MapPut("/", Customize);
        me.MapPost("/pair", Pair);

        // Urządzenie-stand uwierzytelnia się kluczem (na demo: klucz admina).
        var stand = app.MapGroup("/api/stands/sessions").WithTags("Stand").RequireAdminKey();
        stand.MapPost("/", CreateSession);
        stand.MapGet("/{code}", GetSession);
        stand.MapPost("/{code}/complete", Complete);

        return app;
    }

    private static async Task<Results<Ok<AvatarDto>, NoContent>> Get(CurrentUser me, IAvatarService avatars, CancellationToken ct) =>
        await avatars.GetAsync(me.Id, ct) is { } a ? TypedResults.Ok(a) : TypedResults.NoContent();

    private static async Task<Ok<AvatarDto>> Customize(
        CustomizeAvatarRequest request, CurrentUser me, IAvatarService avatars, CancellationToken ct) =>
        TypedResults.Ok(await avatars.CustomizeAsync(me.Id, request, ct));

    private static async Task<Ok<StandSessionDto>> Pair(
        PairStandRequest request, CurrentUser me, IAvatarService avatars, CancellationToken ct) =>
        TypedResults.Ok(await avatars.PairAsync(me.Id, request.Code, ct));

    private static async Task<Ok<StandSessionDto>> CreateSession(
        CreateStandSessionRequest request, IAvatarService avatars, CancellationToken ct) =>
        TypedResults.Ok(await avatars.CreateSessionAsync(request.StandName, ct));

    private static async Task<Ok<StandSessionDto>> GetSession(string code, IAvatarService avatars, CancellationToken ct) =>
        TypedResults.Ok(await avatars.GetSessionAsync(code, ct));

    private static async Task<Ok<StandSessionDto>> Complete(string code, IAvatarService avatars, CancellationToken ct) =>
        TypedResults.Ok(await avatars.CompleteScanAsync(code, ct));
}
