using Kibic.Api.Data;
using Kibic.Api.Endpoints;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Extensions;

public static class WebApplicationExtensions
{
    public static WebApplication MapAppEndpoints(this WebApplication app)
    {
        app.MapHealthEndpoints();
        app.MapUserEndpoints();
        app.MapMatchEndpoints();
        app.MapLeaderboardEndpoints();
        app.MapQuizEndpoints();
        app.MapPenaltyEndpoints();
        app.MapDuelEndpoints();
        app.MapRewardEndpoints();
        app.MapAvatarEndpoints();
        app.MapPhotoEndpoints();
        app.MapClipEndpoints();
        app.MapLeagueEndpoints();
        app.MapQuestionEndpoints();
        app.MapFaceClipEndpoints();
        app.MapHeadballEndpoints();
        app.MapStandArenaEndpoints();
        app.MapQuizDuelEndpoints();
        app.MapPollEndpoints();
        app.MapWatchRoomEndpoints();
        app.MapMatchPrizeEndpoints();
        app.MapBrandingEndpoints();
        app.MapAdminEndpoints();

        return app;
    }

    public static async Task InitDatabaseAsync(this WebApplication app)
    {
        await using var scope = app.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.MigrateAsync();
        await SeedData.EnsureSeededAsync(db, scope.ServiceProvider.GetRequiredService<TimeProvider>());
    }
}
