using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;

namespace Kibic.Api.Endpoints;

public static class BrandingEndpoints
{
    public static IEndpointRouteBuilder MapBrandingEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/branding", async (IBrandingService s, CancellationToken ct) => TypedResults.Ok(await s.GetAsync(ct))).WithTags("Branding");
        app.MapPut("/api/admin/branding", async (BrandingDto req, IBrandingService s, CancellationToken ct) => TypedResults.Ok(await s.UpdateAsync(req, ct)))
            .WithTags("Admin").RequireAdminKey();
        return app;
    }
}
