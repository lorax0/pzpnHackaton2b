using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;

namespace Kibic.Api.Endpoints;

public static class WatchRoomEndpoints
{
    public static IEndpointRouteBuilder MapWatchRoomEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api").WithTags("Watch rooms").RequireUser();
        g.MapGet("/matches/{matchId:int}/rooms", async (int matchId, CurrentUser me, IWatchRoomService s, CancellationToken ct) =>
            TypedResults.Ok(await s.MineAsync(me.Id, matchId, ct)));
        g.MapPost("/matches/{matchId:int}/rooms", async (int matchId, CreateWatchRoomRequest req, CurrentUser me, IWatchRoomService s, CancellationToken ct) =>
            TypedResults.Ok(await s.CreateAsync(me.Id, matchId, req.Name, ct)));
        g.MapGet("/rooms/invite/{code}", async (string code, CurrentUser me, IWatchRoomService s, CancellationToken ct) =>
            TypedResults.Ok(await s.InviteAsync(me.Id, code, ct)));
        g.MapPost("/rooms/join/{code}", async (string code, CurrentUser me, IWatchRoomService s, CancellationToken ct) =>
            TypedResults.Ok(await s.JoinAsync(me.Id, code, ct)));
        g.MapGet("/rooms/{id:int}", async (int id, long? after, CurrentUser me, IWatchRoomService s, CancellationToken ct) =>
            TypedResults.Ok(await s.GetAsync(me.Id, id, after ?? 0, ct)));
        g.MapPost("/rooms/{id:int}/messages", async (int id, SendRoomMessageRequest req, CurrentUser me, IWatchRoomService s, CancellationToken ct) =>
            TypedResults.Ok(await s.SendAsync(me.Id, id, req.Text, ct)));
        g.MapPost("/rooms/{id:int}/leave", async (int id, CurrentUser me, IWatchRoomService s, CancellationToken ct) =>
        {
            await s.LeaveAsync(me.Id, id, ct);
            return TypedResults.NoContent();
        });
        return app;
    }
}
