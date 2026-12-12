using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Endpoints;

public static class MatchPrizeEndpoints
{
    public static IEndpointRouteBuilder MapMatchPrizeEndpoints(this IEndpointRouteBuilder app)
    {
        // Lista zwycięzców jest publiczna (telebim, karta meczu); kod vouchera tylko dla właściciela.
        app.MapGet("/api/matches/{id:int}/prizes", async (int id, HttpRequest http, AppDbContext db, CancellationToken ct) =>
            TypedResults.Ok(await Query(db.MatchPrizes.Where(p => p.MatchId == id), http.OptionalUserId()).ToListAsync(ct))).WithTags("Prizes");
        app.MapGet("/api/me/prizes", async (CurrentUser me, AppDbContext db, CancellationToken ct) =>
            TypedResults.Ok(await Query(db.MatchPrizes.Where(p => p.UserId == me.Id), me.Id).ToListAsync(ct))).WithTags("Prizes").RequireUser();
        return app;
    }

    private static IQueryable<MatchPrizeDto> Query(IQueryable<MatchPrize> prizes, Guid? me) =>
        prizes.AsNoTracking()
            .OrderByDescending(p => p.CreatedAt).ThenBy(p => p.Mode).ThenBy(p => p.Rank)
            .Select(p => new MatchPrizeDto(p.MatchId, p.Match.HomeTeam.Name + " – " + p.Match.AwayTeam.Name, p.Mode, p.Rank, p.Title, p.Emoji,
                p.UserId, p.User.Nick, p.Points, p.UserId == me, p.UserId == me ? p.Code : null, p.CreatedAt));
}
