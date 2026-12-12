using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class RewardEndpoints
{
    public static IEndpointRouteBuilder MapRewardEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/rewards").WithTags("Rewards");
        group.MapGet("/", List);
        group.MapPost("/{id:int}/redeem", Redeem).RequireUser();
        app.MapGet("/api/me/rewards", Mine).WithTags("Rewards").RequireUser();
        return app;
    }

    private static async Task<Ok<IReadOnlyList<RewardDto>>> List(IRewardService rewards, CancellationToken ct) =>
        TypedResults.Ok(await rewards.ListAsync(ct));

    private static async Task<Ok<RedemptionDto>> Redeem(int id, CurrentUser me, IRewardService rewards, CancellationToken ct) =>
        TypedResults.Ok(await rewards.RedeemAsync(me.Id, id, ct));

    private static async Task<Ok<IReadOnlyList<RedemptionDto>>> Mine(CurrentUser me, IRewardService rewards, CancellationToken ct) =>
        TypedResults.Ok(await rewards.MyRedemptionsAsync(me.Id, ct));
}
