using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class QuizDuelEndpoints
{
    public static IEndpointRouteBuilder MapQuizDuelEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/quiz-duels").WithTags("Quiz duels").RequireUser();
        g.MapPost("/queue", async (CurrentUser me, IQuizDuelService s, CancellationToken ct) => TypedResults.Ok(await s.QueueAsync(me.Id, ct)));
        g.MapGet("/active", Active);
        g.MapGet("/{id:int}", async (int id, CurrentUser me, IQuizDuelService s, CancellationToken ct) => TypedResults.Ok(await s.GetAsync(me.Id, id, ct)));
        g.MapPost("/{id:int}/answers", async (int id, QuizDuelAnswerRequest req, CurrentUser me, IQuizDuelService s, CancellationToken ct) =>
            TypedResults.Ok(await s.AnswerAsync(me.Id, id, req, ct)));
        g.MapPost("/{id:int}/bot", async (int id, CurrentUser me, IQuizDuelService s, CancellationToken ct) => TypedResults.Ok(await s.PlayBotAsync(me.Id, id, ct)));
        g.MapPost("/{id:int}/cancel", async (int id, CurrentUser me, IQuizDuelService s, CancellationToken ct) => TypedResults.Ok(await s.CancelAsync(me.Id, id, ct)));
        return app;
    }

    private static async Task<Results<Ok<QuizDuelDto>, NoContent>> Active(CurrentUser me, IQuizDuelService s, CancellationToken ct) =>
        await s.GetActiveAsync(me.Id, ct) is { } d ? TypedResults.Ok(d) : TypedResults.NoContent();
}
