using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class UserEndpoints
{
    public static IEndpointRouteBuilder MapUserEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/users").WithTags("Users");
        group.MapPost("/login", Login);

        var me = app.MapGroup("/api/me").WithTags("Me").RequireUser();
        me.MapGet("/", GetMe);
        me.MapPut("/", UpdateMe);
        me.MapGet("/profile", GetProfile);

        return app;
    }

    private static async Task<Results<Ok<UserDto>, ValidationProblem>> Login(
        LoginRequest request, IUserService users, CancellationToken ct)
    {
        var nick = request.Nick?.Trim() ?? "";
        if (nick.Length is < 3 or > 32)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["nick"] = ["Nick musi mieć od 3 do 32 znaków."]
            });
        }

        return TypedResults.Ok(await users.LoginAsync(nick, ct));
    }

    private static async Task<Results<Ok<UserDto>, NotFound>> GetMe(CurrentUser me, IUserService users, CancellationToken ct)
    {
        var user = await users.GetAsync(me.Id, ct);
        return user is null ? TypedResults.NotFound() : TypedResults.Ok(user);
    }

    private static async Task<Ok<UserDto>> UpdateMe(
        UpdateProfileRequest request, CurrentUser me, IUserService users, CancellationToken ct) =>
        TypedResults.Ok(await users.UpdateProfileAsync(me.Id, request, ct));

    private static async Task<Ok<ProfileDto>> GetProfile(CurrentUser me, IProfileService profiles, CancellationToken ct) =>
        TypedResults.Ok(await profiles.GetAsync(me.Id, ct));
}
