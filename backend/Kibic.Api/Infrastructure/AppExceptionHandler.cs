using Microsoft.AspNetCore.Diagnostics;

namespace Kibic.Api.Infrastructure;

public class AppExceptionHandler(IProblemDetailsService problemDetails) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext ctx, Exception exception, CancellationToken ct)
    {
        var (status, title) = exception switch
        {
            AppException app => (app.StatusCode, app.Message),
            // Brak/zły body, brak nagłówka X-User-Id itp. — błąd klienta, nie 500.
            BadHttpRequestException bad => (bad.StatusCode, "Niepoprawne żądanie."),
            _ => (0, "")
        };
        if (status == 0) return false;

        ctx.Response.StatusCode = status;
        return await problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = ctx,
            Exception = exception,
            ProblemDetails = { Status = status, Title = title }
        });
    }
}
