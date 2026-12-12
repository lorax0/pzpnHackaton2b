using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class QuizEndpoints
{
    public static IEndpointRouteBuilder MapQuizEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/quiz").WithTags("Quiz").RequireUser();
        group.MapGet("/today", Today);
        group.MapPost("/today/start", Start);
        group.MapPost("/today/guess", Guess);
        group.MapGet("/players", Players);
        return app;
    }

    private static async Task<Ok<QuizStateDto>> Today(CurrentUser me, IQuizService quiz, CancellationToken ct) =>
        TypedResults.Ok(await quiz.GetTodayAsync(me.Id, ct));

    private static async Task<Ok<QuizStateDto>> Start(CurrentUser me, IQuizService quiz, CancellationToken ct) =>
        TypedResults.Ok(await quiz.StartAsync(me.Id, ct));

    private static async Task<Ok<QuizStateDto>> Guess(
        QuizGuessRequest request, CurrentUser me, IQuizService quiz, CancellationToken ct) =>
        TypedResults.Ok(await quiz.GuessAsync(me.Id, request.PlayerId, ct));

    private static async Task<Ok<IReadOnlyList<QuizPlayerOptionDto>>> Players(IQuizService quiz, CancellationToken ct) =>
        TypedResults.Ok(await quiz.PlayersAsync(ct));
}
