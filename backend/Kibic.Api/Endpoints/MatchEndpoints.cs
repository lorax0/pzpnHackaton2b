using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class MatchEndpoints
{
    public static IEndpointRouteBuilder MapMatchEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/matches").WithTags("Matches");
        group.MapGet("/", List);
        group.MapGet("/{id:int}", Get);
        group.MapGet("/{id:int}/leaderboard", Leaderboard);

        var card = app.MapGroup("/api/matches/{id:int}/card").WithTags("Match card").RequireUser();
        card.MapGet("/", GetCard);
        card.MapPost("/check-in", CheckIn);
        card.MapPost("/predictions", Predict);
        card.MapPost("/flash", Flash);

        return app;
    }

    private static async Task<Ok<IReadOnlyList<MatchSummaryDto>>> List(IMatchService matches, CancellationToken ct) =>
        TypedResults.Ok(await matches.ListAsync(ct));

    private static async Task<Ok<MatchDetailsDto>> Get(int id, IMatchService matches, CancellationToken ct) =>
        TypedResults.Ok(await matches.GetDetailsAsync(id, ct));

    private static async Task<Ok<LeaderboardDto>> Leaderboard(
        int id, HttpRequest http, ILeaderboardService leaderboards, CancellationToken ct,
        LeaderboardMode mode = LeaderboardMode.All, int top = 10) =>
        TypedResults.Ok(await leaderboards.ForMatchAsync(id, mode, top, http.OptionalUserId(), ct));

    private static async Task<Ok<CardDto>> GetCard(int id, CurrentUser me, IMatchCardService cards, CancellationToken ct) =>
        TypedResults.Ok(await cards.GetOrCreateAsync(me.Id, id, ct));

    private static async Task<Ok<CheckInResultDto>> CheckIn(
        int id, CheckInRequest request, CurrentUser me, IMatchCardService cards, CancellationToken ct) =>
        TypedResults.Ok(await cards.CheckInAsync(me.Id, id, request, ct));

    private static async Task<Ok<CardDto>> Predict(
        int id, SubmitPredictionRequest request, CurrentUser me, IMatchCardService cards, CancellationToken ct) =>
        TypedResults.Ok(await cards.SubmitPredictionAsync(me.Id, id, request, ct));

    private static async Task<Ok<CardDto>> Flash(int id, CurrentUser me, IMatchCardService cards, CancellationToken ct) =>
        TypedResults.Ok(await cards.PlaceFlashAsync(me.Id, id, ct));
}
