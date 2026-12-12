using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kibic.Api.Endpoints;

public static class QuestionEndpoints
{
    public static IEndpointRouteBuilder MapQuestionEndpoints(this IEndpointRouteBuilder app)
    {
        // Lista bez kibica też działa — korzysta z niej telebim.
        app.MapGet("/api/matches/{id:int}/questions", List).WithTags("Questions");
        app.MapPost("/api/matches/{id:int}/questions/{questionId:int}/answer", Answer).WithTags("Questions").RequireUser();

        var admin = app.MapGroup("/api/admin").WithTags("Admin").RequireAdminKey();
        admin.MapGet("/matches/{id:int}/questions", AdminList);
        admin.MapPost("/matches/{id:int}/questions", Create);
        admin.MapPost("/questions/{questionId:int}/close", Close);
        admin.MapPost("/questions/{questionId:int}/resolve", Resolve);
        return app;
    }

    private static async Task<Ok<IReadOnlyList<QuestionDto>>> List(int id, HttpRequest http, ISpecialQuestionService questions, CancellationToken ct) =>
        TypedResults.Ok(await questions.ForMatchAsync(id, http.OptionalUserId(), ct));

    private static async Task<Ok<QuestionDto>> Answer(
        int id, int questionId, AnswerQuestionRequest req, CurrentUser me, ISpecialQuestionService questions, CancellationToken ct) =>
        TypedResults.Ok(await questions.AnswerAsync(me.Id, id, questionId, req.Option, ct));

    private static async Task<Ok<IReadOnlyList<AdminQuestionDto>>> AdminList(int id, ISpecialQuestionService questions, CancellationToken ct) =>
        TypedResults.Ok(await questions.AdminListAsync(id, ct));

    private static async Task<Ok<AdminQuestionDto>> Create(int id, CreateQuestionRequest req, ISpecialQuestionService questions, CancellationToken ct) =>
        TypedResults.Ok(await questions.CreateAsync(id, req, ct));

    private static async Task<Ok<AdminQuestionDto>> Close(int questionId, ISpecialQuestionService questions, CancellationToken ct) =>
        TypedResults.Ok(await questions.CloseAsync(questionId, ct));

    private static async Task<Ok<AdminQuestionDto>> Resolve(int questionId, ResolveQuestionRequest req, ISpecialQuestionService questions, CancellationToken ct) =>
        TypedResults.Ok(await questions.ResolveAsync(questionId, req.CorrectOption, ct));
}
