namespace Kibic.Api.Infrastructure;

public static class AdminKeyExtensions
{
    public const string Header = "X-Admin-Key";

    /// <summary>Prosty klucz admina z konfiguracji (Admin:Key) — wystarczy na demo.</summary>
    public static TBuilder RequireAdminKey<TBuilder>(this TBuilder builder) where TBuilder : IEndpointConventionBuilder
    {
        builder.AddEndpointFilter(async (ctx, next) =>
        {
            var http = ctx.HttpContext;
            var expected = http.RequestServices.GetRequiredService<IConfiguration>()["Admin:Key"];
            if (string.IsNullOrEmpty(expected) || http.Request.Headers[Header] != expected)
                return TypedResults.Problem("Niepoprawny klucz admina.", statusCode: 401);

            return await next(ctx);
        });
        return builder;
    }
}
