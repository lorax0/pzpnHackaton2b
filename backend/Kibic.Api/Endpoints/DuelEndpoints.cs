using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class DuelEndpoints
{
    public static IEndpointRouteBuilder MapDuelEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/duels").WithTags("Penalty duels").RequireUser();
        group.MapPost("/queue", Queue);
        group.MapGet("/active", Active);
        group.MapGet("/{id:int}", Get);
        group.MapPost("/{id:int}/moves", Move);
        group.MapPost("/{id:int}/bot", Bot);
        group.MapPost("/{id:int}/cancel", Cancel);
        return app;
    }

    private static async Task<Ok<DuelDto>> Queue(CurrentUser me, IDuelService duels, CancellationToken ct) =>
        TypedResults.Ok(await duels.QueueAsync(me.Id, ct));

    private static async Task<Results<Ok<DuelDto>, NoContent>> Active(CurrentUser me, IDuelService duels, CancellationToken ct) =>
        await duels.GetActiveAsync(me.Id, ct) is { } d ? TypedResults.Ok(d) : TypedResults.NoContent();

    private static async Task<Ok<DuelDto>> Get(int id, CurrentUser me, IDuelService duels, CancellationToken ct) =>
        TypedResults.Ok(await duels.GetAsync(me.Id, id, ct));

    private static async Task<Ok<DuelDto>> Move(int id, DuelMoveRequest request, CurrentUser me, IDuelService duels, CancellationToken ct) =>
        TypedResults.Ok(await duels.MoveAsync(me.Id, id, request, ct));

    private static async Task<Ok<DuelDto>> Bot(int id, CurrentUser me, IDuelService duels, CancellationToken ct) =>
        TypedResults.Ok(await duels.PlayBotAsync(me.Id, id, ct));

    private static async Task<Ok<DuelDto>> Cancel(int id, CurrentUser me, IDuelService duels, CancellationToken ct) =>
        TypedResults.Ok(await duels.CancelAsync(me.Id, id, ct));
}
