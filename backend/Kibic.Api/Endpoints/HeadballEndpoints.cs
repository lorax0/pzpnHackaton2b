using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class HeadballEndpoints
{
    public static IEndpointRouteBuilder MapHeadballEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/headball").WithTags("Headball").RequireUser();
        g.MapGet("/", Summary);
        g.MapPost("/matches", Start);
        g.MapPost("/matches/{id:int}/finish", Finish);
        return app;
    }

    private static async Task<Ok<HeadballSummaryDto>> Summary(CurrentUser me, IHeadballService games, CancellationToken ct) =>
        TypedResults.Ok(await games.SummaryAsync(me.Id, ct));

    private static async Task<Ok<HeadballStartDto>> Start(HeadballStartRequest req, CurrentUser me, IHeadballService games, CancellationToken ct) =>
        TypedResults.Ok(await games.StartAsync(me.Id, req.Difficulty, ct));

    private static async Task<Ok<HeadballResultDto>> Finish(int id, HeadballFinishRequest req, CurrentUser me, IHeadballService games, CancellationToken ct) =>
        TypedResults.Ok(await games.FinishAsync(me.Id, id, req.MyGoals, req.BotGoals, ct));
}
