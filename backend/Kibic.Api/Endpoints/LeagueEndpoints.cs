using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class LeagueEndpoints
{
    public static IEndpointRouteBuilder MapLeagueEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/leagues").WithTags("Leagues").RequireUser();
        g.MapGet("/", Mine);
        g.MapPost("/", Create);
        g.MapGet("/invite/{code}", Invite);
        g.MapPost("/join", Join);
        g.MapGet("/{id:int}", Get);
        g.MapGet("/{id:int}/leaderboard", Leaderboard);
        g.MapPost("/{id:int}/leave", Leave);
        return app;
    }

    private static async Task<Ok<IReadOnlyList<LeagueDto>>> Mine(CurrentUser me, ILeagueService leagues, CancellationToken ct) =>
        TypedResults.Ok(await leagues.MineAsync(me.Id, ct));

    private static async Task<Ok<LeagueDto>> Create(CreateLeagueRequest req, CurrentUser me, ILeagueService leagues, CancellationToken ct) =>
        TypedResults.Ok(await leagues.CreateAsync(me.Id, req.Name, ct));

    private static async Task<Ok<LeagueInviteDto>> Invite(string code, CurrentUser me, ILeagueService leagues, CancellationToken ct) =>
        TypedResults.Ok(await leagues.InviteAsync(me.Id, code, ct));

    private static async Task<Ok<LeagueDto>> Join(JoinLeagueRequest req, CurrentUser me, ILeagueService leagues, CancellationToken ct) =>
        TypedResults.Ok(await leagues.JoinAsync(me.Id, req.Code, ct));

    private static async Task<Ok<LeagueDto>> Get(int id, CurrentUser me, ILeagueService leagues, CancellationToken ct) =>
        TypedResults.Ok(await leagues.GetAsync(me.Id, id, ct));

    private static async Task<Ok<LeaderboardDto>> Leaderboard(
        int id, CurrentUser me, ILeagueService leagues, CancellationToken ct,
        LeaderboardMode mode = LeaderboardMode.All, int? matchId = null) =>
        TypedResults.Ok(await leagues.LeaderboardAsync(me.Id, id, mode, matchId, ct));

    private static async Task<NoContent> Leave(int id, CurrentUser me, ILeagueService leagues, CancellationToken ct)
    {
        await leagues.LeaveAsync(me.Id, id, ct);
        return TypedResults.NoContent();
    }
}
