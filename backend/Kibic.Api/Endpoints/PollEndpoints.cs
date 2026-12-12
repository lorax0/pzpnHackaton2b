using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class PollEndpoints
{
    public static IEndpointRouteBuilder MapPollEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/polls").WithTags("Polls");
        g.MapGet("/", async (HttpRequest http, IPollService s, CancellationToken ct) => TypedResults.Ok(await s.ListAsync(http.OptionalUserId(), false, ct)));
        g.MapPost("/{id:int}/vote", async (int id, VotePollRequest req, CurrentUser me, IPollService s, CancellationToken ct) =>
            TypedResults.Ok(await s.VoteAsync(me.Id, id, req.Option, ct))).RequireUser();
        g.MapGet("/goal-song", GoalSong);

        var admin = app.MapGroup("/api/admin/polls").WithTags("Admin").RequireAdminKey();
        admin.MapGet("/", async (IPollService s, CancellationToken ct) => TypedResults.Ok(await s.ListAsync(null, true, ct)));
        admin.MapPost("/", async (CreatePollRequest req, IPollService s, CancellationToken ct) => TypedResults.Ok(await s.CreateAsync(req, ct)));
        admin.MapPost("/{id:int}/close", async (int id, IPollService s, CancellationToken ct) => TypedResults.Ok(await s.CloseAsync(id, ct)));
        admin.MapDelete("/{id:int}", async (int id, IPollService s, CancellationToken ct) =>
        {
            await s.DeleteAsync(id, ct);
            return TypedResults.NoContent();
        });
        return app;
    }

    private static async Task<Results<Ok<GoalSongDto>, NoContent>> GoalSong(IPollService s, CancellationToken ct) =>
        await s.GoalSongAsync(ct) is { } song ? TypedResults.Ok(song) : TypedResults.NoContent();
}
