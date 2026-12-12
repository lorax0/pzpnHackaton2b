using Kibic.Api.Data;

namespace Kibic.Api.Endpoints;

public static class HealthEndpoints
{
    public static IEndpointRouteBuilder MapHealthEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/health", async (AppDbContext db, CancellationToken ct) =>
                TypedResults.Ok(new { status = "ok", database = await db.Database.CanConnectAsync(ct) }))
            .WithTags("Health");

        return app;
    }
}
