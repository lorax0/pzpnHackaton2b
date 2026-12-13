using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class StandArenaEndpoints
{
    public static IEndpointRouteBuilder MapStandArenaEndpoints(this IEndpointRouteBuilder app)
    {
        // Telefon kibica: dołącza kodem z ekranu standu i śledzi mecz.
        var fan = app.MapGroup("/api/arena").WithTags("StandArena").RequireUser();
        fan.MapGet("/{code}", (string code, CurrentUser me, IStandArenaService s, CancellationToken ct) => Ok(s.GetForUserAsync(me.Id, code, ct)));
        fan.MapPost("/{code}/join", (string code, CurrentUser me, IStandArenaService s, CancellationToken ct) => Ok(s.JoinAsync(me.Id, code, ct)));

        // Ekran standu (klucz urządzenia — na demo klucz admina).
        var stand = app.MapGroup("/api/stands/arena").WithTags("StandArena").RequireAdminKey();
        stand.MapPost("/", (CreateStandArenaRequest r, IStandArenaService s, CancellationToken ct) => Ok(s.CreateAsync(r.StandName, ct)));
        stand.MapGet("/{code}", (string code, IStandArenaService s, CancellationToken ct) => Ok(s.GetAsync(code, ct)));
        stand.MapDelete("/{code}/players/{slot:int}", (string code, int slot, IStandArenaService s, CancellationToken ct) => Ok(s.RemovePlayerAsync(code, slot, ct)));
        stand.MapPost("/{code}/start", (string code, IStandArenaService s, CancellationToken ct) => Ok(s.StartAsync(code, ct)));
        stand.MapPost("/{code}/finish", (string code, StandArenaFinishRequest r, IStandArenaService s, CancellationToken ct) => Ok(s.FinishAsync(code, r.Score1, r.Score2, ct)));
        stand.MapPost("/{code}/rematch", (string code, IStandArenaService s, CancellationToken ct) => Ok(s.RematchAsync(code, ct)));
        return app;
    }

    private static async Task<Ok<StandArenaDto>> Ok(Task<StandArenaDto> dto) => TypedResults.Ok(await dto);
}
