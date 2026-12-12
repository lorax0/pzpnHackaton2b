using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class PenaltyEndpoints
{
    public static IEndpointRouteBuilder MapPenaltyEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/penalties").WithTags("Penalties").RequireUser();
        group.MapGet("/today", Today);
        group.MapPost("/shot", Shoot);
        return app;
    }

    private static async Task<Ok<PenaltyStateDto>> Today(CurrentUser me, IPenaltyService penalties, CancellationToken ct) =>
        TypedResults.Ok(await penalties.GetTodayAsync(me.Id, ct));

    private static async Task<Ok<PenaltyStateDto>> Shoot(
        PenaltyShotRequest request, CurrentUser me, IPenaltyService penalties, CancellationToken ct) =>
        TypedResults.Ok(await penalties.ShootAsync(me.Id, request.Zone, ct));
}
