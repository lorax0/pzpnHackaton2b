using Kibic.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Infrastructure;

/// <summary>
/// Zalogowany kibic (nagłówek X-User-Id). Dostępny jako parametr endpointu
/// w grupach oznaczonych <see cref="CurrentUserExtensions.RequireUser"/>.
/// </summary>
public sealed record CurrentUser(Guid Id)
{
    public const string Header = "X-User-Id";

    /// <summary>
    /// Bindowanie dzieje się przed filtrami — tu tylko parsujemy nagłówek (brak = Guid.Empty),
    /// a filtr z RequireUser odrzuca żądanie z 401, jeśli kibica nie ma.
    /// </summary>
    public static ValueTask<CurrentUser?> BindAsync(HttpContext ctx) =>
        ValueTask.FromResult<CurrentUser?>(new CurrentUser(TryParse(ctx, out var id) ? id : Guid.Empty));

    internal static bool TryParse(HttpContext ctx, out Guid id) =>
        Guid.TryParse(ctx.Request.Headers[Header], out id);
}

public static class CurrentUserExtensions
{
    public static TBuilder RequireUser<TBuilder>(this TBuilder builder) where TBuilder : IEndpointConventionBuilder
    {
        builder.AddEndpointFilter(async (ctx, next) =>
        {
            var http = ctx.HttpContext;
            if (!CurrentUser.TryParse(http, out var id))
                return TypedResults.Problem("Brak nagłówka X-User-Id.", statusCode: 401);

            var db = http.RequestServices.GetRequiredService<AppDbContext>();
            if (!await db.Users.AnyAsync(u => u.Id == id))
                return TypedResults.Problem("Nieznany kibic.", statusCode: 401);

            return await next(ctx);
        });
        return builder;
    }
}
