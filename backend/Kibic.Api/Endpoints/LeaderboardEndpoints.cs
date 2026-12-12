using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class LeaderboardEndpoints
{
    public static IEndpointRouteBuilder MapLeaderboardEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGroup("/api/leaderboards").WithTags("Leaderboards")
            .MapGet("/season", Season);
        return app;
    }

    private static async Task<Ok<LeaderboardDto>> Season(
        HttpRequest http, ILeaderboardService leaderboards, CancellationToken ct,
        LeaderboardMode mode = LeaderboardMode.All, int top = 20) =>
        TypedResults.Ok(await leaderboards.SeasonAsync(mode, top, http.OptionalUserId(), ct));
}
