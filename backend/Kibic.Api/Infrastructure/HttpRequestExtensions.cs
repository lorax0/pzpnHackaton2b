namespace Kibic.Api.Infrastructure;

public static class HttpRequestExtensions
{
    /// <summary>Id kibica z nagłówka, jeśli jest — dla endpointów publicznych, które mogą pokazać "Twoje miejsce".</summary>
    public static Guid? OptionalUserId(this HttpRequest request) =>
        Guid.TryParse(request.Headers[CurrentUser.Header], out var id) ? id : null;
}
