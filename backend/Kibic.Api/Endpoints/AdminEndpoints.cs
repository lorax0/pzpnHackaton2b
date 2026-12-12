using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Endpoints;

public static class AdminEndpoints
{
    public static IEndpointRouteBuilder MapAdminEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/admin").WithTags("Admin").RequireAdminKey();

        group.MapGet("/teams", Teams);
        group.MapPost("/matches", Create);
        group.MapGet("/matches/{id:int}", Get);
        group.MapPost("/matches/{id:int}/status", SetStatus);
        group.MapPost("/matches/{id:int}/goals", AddGoal);
        group.MapDelete("/matches/{id:int}/goals/{goalId:int}", RemoveGoal);
        group.MapGet("/matches/{id:int}/tv-code", TvCode);
        group.MapPost("/matches/{id:int}/settle", Settle);
        group.MapPost("/matches/{id:int}/demo-fans", DemoFans);

        return app;
    }

    private static async Task<Ok<List<TeamDto>>> Teams(AppDbContext db, CancellationToken ct) =>
        TypedResults.Ok(await db.Teams.AsNoTracking().OrderBy(t => t.Name)
            .Select(t => new TeamDto(t.Id, t.Name, t.ShortName, t.Color)).ToListAsync(ct));

    private static async Task<Created<AdminMatchDto>> Create(
        CreateMatchRequest request, IAdminMatchService admin, CancellationToken ct)
    {
        var match = await admin.CreateAsync(request, ct);
        return TypedResults.Created($"/api/admin/matches/{match.Match.Id}", match);
    }

    private static async Task<Ok<AdminMatchDto>> Get(int id, IAdminMatchService admin, CancellationToken ct) =>
        TypedResults.Ok(await admin.GetAsync(id, ct));

    private static async Task<Ok<AdminMatchDto>> SetStatus(
        int id, SetStatusRequest request, IAdminMatchService admin, CancellationToken ct) =>
        TypedResults.Ok(await admin.SetStatusAsync(id, request.Status, ct));

    private static async Task<Ok<AdminMatchDto>> AddGoal(
        int id, AddGoalRequest request, IAdminMatchService admin, CancellationToken ct) =>
        TypedResults.Ok(await admin.AddGoalAsync(id, request, ct));

    private static async Task<Ok<AdminMatchDto>> RemoveGoal(
        int id, int goalId, IAdminMatchService admin, CancellationToken ct) =>
        TypedResults.Ok(await admin.RemoveGoalAsync(id, goalId, ct));

    private static async Task<Ok<TvCodeDto>> TvCode(int id, IAdminMatchService admin, CancellationToken ct) =>
        TypedResults.Ok(await admin.GetTvCodeAsync(id, ct));

    private static async Task<Ok<object>> DemoFans(int id, IDemoService demo, CancellationToken ct) =>
        TypedResults.Ok<object>(new { created = await demo.SeedFansAsync(id, ct) });

    private static async Task<Ok<SettlementResultDto>> Settle(int id, ISettlementService settlement, CancellationToken ct) =>
        TypedResults.Ok(await settlement.SettleAsync(id, ct));
}
