using System.Security.Cryptography;
using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IDuelService
{
    /// <summary>Dołącza do czekającego kibica albo zakłada nowy pojedynek w kolejce.</summary>
    Task<DuelDto> QueueAsync(Guid userId, CancellationToken ct);
    Task<DuelDto?> GetActiveAsync(Guid userId, CancellationToken ct);
    Task<DuelDto> GetAsync(Guid userId, int duelId, CancellationToken ct);
    Task<DuelDto> MoveAsync(Guid userId, int duelId, DuelMoveRequest move, CancellationToken ct);
    Task<DuelDto> PlayBotAsync(Guid userId, int duelId, CancellationToken ct);
    Task<DuelDto> CancelAsync(Guid userId, int duelId, CancellationToken ct);
}

/// <summary>
/// Pojedynki PvP w rzutach karnych. Cała logika po stronie serwera: ruchy są ukryte do czasu,
/// aż obaj zagrają; brak ruchu w 15 s = losowy ruch. Zmiany pojedynku idą pod blokadą wiersza
/// (SELECT ... FOR UPDATE), bo obaj gracze strzelają w tę samą rundę jednocześnie.
/// </summary>
public class DuelService(AppDbContext db, IPointsService points, TimeProvider clock) : IDuelService
{
    private static readonly TimeSpan MoveGrace = TimeSpan.FromSeconds(1);
    private static readonly TimeSpan QueueTtl = TimeSpan.FromMinutes(3);
    private static readonly TimeZoneInfo Poland = TimeZoneInfo.FindSystemTimeZoneById("Europe/Warsaw");
    private const long MatchmakingLock = 0x4B49424943; // "KIBIC"

    public async Task<DuelDto> QueueAsync(Guid userId, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        // Jedna kolejka — serializujemy dobieranie par, żeby dwie osoby nie założyły dwóch poczekalni naraz.
        await db.Database.ExecuteSqlRawAsync($"SELECT pg_advisory_xact_lock({MatchmakingLock})", ct);

        var mine = await db.PenaltyDuels
            .Where(d => (d.PlayerAId == userId || d.PlayerBId == userId)
                        && (d.Status == DuelStatus.Waiting || d.Status == DuelStatus.Active))
            .Select(d => (int?)d.Id).FirstOrDefaultAsync(ct);
        if (mine is { } existing)
        {
            await tx.CommitAsync(ct);
            return await GetAsync(userId, existing, ct);
        }

        var since = Now - QueueTtl;
        var waiting = await db.PenaltyDuels.Include(d => d.Rounds)
            .Where(d => d.Status == DuelStatus.Waiting && d.PlayerAId != userId && d.CreatedAt > since)
            .OrderBy(d => d.CreatedAt)
            .FirstOrDefaultAsync(ct);

        if (waiting is not null)
        {
            waiting.PlayerBId = userId;
            Start(waiting);
        }
        else
        {
            waiting = new PenaltyDuel { PlayerAId = userId, CreatedAt = Now };
            db.PenaltyDuels.Add(waiting);
        }

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return await GetAsync(userId, waiting.Id, ct);
    }

    public async Task<DuelDto?> GetActiveAsync(Guid userId, CancellationToken ct)
    {
        var id = await db.PenaltyDuels
            .Where(d => (d.PlayerAId == userId || d.PlayerBId == userId)
                        && (d.Status == DuelStatus.Waiting || d.Status == DuelStatus.Active))
            .OrderByDescending(d => d.CreatedAt)
            .Select(d => (int?)d.Id).FirstOrDefaultAsync(ct);
        return id is { } duelId ? await GetAsync(userId, duelId, ct) : null;
    }

    public Task<DuelDto> GetAsync(Guid userId, int duelId, CancellationToken ct) =>
        MutateAsync(userId, duelId, _ => Task.CompletedTask, ct);

    public Task<DuelDto> MoveAsync(Guid userId, int duelId, DuelMoveRequest move, CancellationToken ct)
    {
        if (move.ShotZone is < 0 or >= ScoringRules.PenaltyZones || move.DiveZone is < 0 or >= ScoringRules.PenaltyZones)
            throw AppException.BadRequest("Niepoprawna strefa.");

        return MutateAsync(userId, duelId, async duel =>
        {
            if (duel.Status != DuelStatus.Active) throw AppException.Conflict("Pojedynek nie trwa.");

            var round = CurrentRound(duel);
            var isA = duel.PlayerAId == userId;
            if ((isA ? round.AShot : round.BShot) is not null) throw AppException.Conflict("Ruch w tej rundzie już oddany.");

            if (isA) (round.AShot, round.ADive) = (move.ShotZone, move.DiveZone);
            else (round.BShot, round.BDive) = (move.ShotZone, move.DiveZone);

            await TickAsync(duel, ct);
        }, ct);
    }

    public Task<DuelDto> PlayBotAsync(Guid userId, int duelId, CancellationToken ct) =>
        MutateAsync(userId, duelId, duel =>
        {
            if (duel.Status != DuelStatus.Waiting || duel.PlayerAId != userId)
                throw AppException.Conflict("Nie czekasz już na przeciwnika.");
            if (Now < duel.CreatedAt + ScoringRules.DuelBotAfter)
                throw AppException.Conflict("Poczekaj chwilę — może znajdzie się kibic.");

            duel.IsBot = true;
            Start(duel);
            return Task.CompletedTask;
        }, ct);

    public Task<DuelDto> CancelAsync(Guid userId, int duelId, CancellationToken ct) =>
        MutateAsync(userId, duelId, duel =>
        {
            if (duel.Status != DuelStatus.Waiting) throw AppException.Conflict("Pojedynek już się zaczął.");
            duel.Status = DuelStatus.Cancelled;
            duel.FinishedAt = Now;
            return Task.CompletedTask;
        }, ct);

    /// <summary>Ładuje pojedynek pod blokadą, rozlicza zaległe rundy, wykonuje akcję i zapisuje.</summary>
    private async Task<DuelDto> MutateAsync(Guid userId, int duelId, Func<PenaltyDuel, Task> action, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var duel = await db.PenaltyDuels
                       .FromSqlInterpolated($@"SELECT * FROM ""PenaltyDuels"" WHERE ""Id"" = {duelId} FOR UPDATE")
                       .Include(d => d.Rounds).Include(d => d.PlayerA).Include(d => d.PlayerB)
                       .AsSplitQuery()
                       .FirstOrDefaultAsync(ct)
                   ?? throw AppException.NotFound("Nie ma takiego pojedynku.");
        if (duel.PlayerAId != userId && duel.PlayerBId != userId)
            throw AppException.NotFound("Nie ma takiego pojedynku.");

        await TickAsync(duel, ct);
        await action(duel);

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return ToDto(duel, userId);
    }

    /// <summary>Uzupełnia ruchy bota / spóźnialskich i rozlicza rundę, jeśli komplet.</summary>
    private async Task TickAsync(PenaltyDuel duel, CancellationToken ct)
    {
        if (duel.Status == DuelStatus.Waiting && Now - duel.CreatedAt > QueueTtl)
        {
            duel.Status = DuelStatus.Cancelled;
            duel.FinishedAt = Now;
            return;
        }
        if (duel.Status != DuelStatus.Active) return;

        var round = CurrentRound(duel);
        if (duel.IsBot && round.BShot is null) (round.BShot, round.BDive) = (RandomZone(), RandomZone());

        if (Now > duel.RoundDeadline + MoveGrace)
        {
            round.AShot ??= RandomZone();
            round.ADive ??= RandomZone();
            round.BShot ??= RandomZone();
            round.BDive ??= RandomZone();
        }

        if (round.AShot is null || round.BShot is null) return;
        await ResolveAsync(duel, round, ct);
    }

    private async Task ResolveAsync(PenaltyDuel duel, PenaltyDuelRound round, CancellationToken ct)
    {
        round.AScored = round.AShot != round.BDive;
        round.BScored = round.BShot != round.ADive;
        round.ResolvedAt = Now;
        if (round.AScored == true) duel.ScoreA++;
        if (round.BScored == true) duel.ScoreB++;

        var n = round.Number;
        var decided = n >= ScoringRules.DuelRounds && duel.ScoreA != duel.ScoreB;
        if (decided || n >= ScoringRules.DuelMaxRounds)
            await FinishAsync(duel, ct);
        else
            NewRound(duel, n + 1);
    }

    private async Task FinishAsync(PenaltyDuel duel, CancellationToken ct)
    {
        duel.Status = DuelStatus.Finished;
        duel.FinishedAt = Now;
        duel.RoundDeadline = null;
        duel.WinnerId = duel.ScoreA > duel.ScoreB ? duel.PlayerAId : duel.ScoreB > duel.ScoreA ? duel.PlayerBId : null;

        duel.PointsA = await RewardAsync(duel, duel.PlayerA, duel.ScoreA, duel.ScoreB, ct);
        if (duel.PlayerB is not null)
            duel.PointsB = await RewardAsync(duel, duel.PlayerB, duel.ScoreB, duel.ScoreA, ct);
    }

    private async Task<int> RewardAsync(PenaltyDuel duel, AppUser user, int mine, int theirs, CancellationToken ct)
    {
        var dayStart = TimeZoneInfo.ConvertTimeToUtc(
            DateTime.SpecifyKind(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), Poland).Date, DateTimeKind.Unspecified), Poland);
        var rewardedToday = await db.PenaltyDuels.CountAsync(d =>
            d.Id != duel.Id && d.Status == DuelStatus.Finished && d.FinishedAt >= dayStart &&
            ((d.PlayerAId == user.Id && d.PointsA > 0) || (d.PlayerBId == user.Id && d.PointsB > 0)), ct);
        if (rewardedToday >= ScoringRules.DuelDailyRewarded) return 0;

        var (pts, label) = mine > theirs ? (ScoringRules.DuelWin, "wygrany")
            : mine == theirs ? (ScoringRules.DuelDraw, "remis")
            : (ScoringRules.DuelLoss, "przegrany");
        points.Award(user, pts, $"Pojedynek karnych {mine}:{theirs} ({label})");
        return pts;
    }

    private void Start(PenaltyDuel duel)
    {
        duel.Status = DuelStatus.Active;
        duel.StartedAt = Now;
        NewRound(duel, 1);
    }

    private void NewRound(PenaltyDuel duel, int number)
    {
        duel.Rounds.Add(new PenaltyDuelRound { Number = number });
        duel.CurrentRound = number;
        duel.RoundDeadline = Now + ScoringRules.DuelMoveTime;
    }

    private static PenaltyDuelRound CurrentRound(PenaltyDuel duel) => duel.Rounds.Single(r => r.Number == duel.CurrentRound);

    private DuelDto ToDto(PenaltyDuel d, Guid userId)
    {
        var isA = d.PlayerAId == userId;
        var opponent = isA ? d.PlayerB : d.PlayerA;
        var current = d.Status == DuelStatus.Active ? CurrentRound(d) : null;

        var rounds = d.Rounds.Where(r => r.ResolvedAt != null).OrderBy(r => r.Number)
            .Select(r => isA
                ? new DuelRoundDto(r.Number, r.AShot!.Value, r.ADive!.Value, r.BShot!.Value, r.BDive!.Value, r.AScored!.Value, r.BScored!.Value)
                : new DuelRoundDto(r.Number, r.BShot!.Value, r.BDive!.Value, r.AShot!.Value, r.ADive!.Value, r.BScored!.Value, r.AScored!.Value))
            .ToList();

        // Z wyniku, nie z WinnerId — bot nie ma konta, więc jego wygrana ma WinnerId = null.
        var (mine, theirs) = isA ? (d.ScoreA, d.ScoreB) : (d.ScoreB, d.ScoreA);
        DuelResult? result = d.Status != DuelStatus.Finished ? null
            : mine > theirs ? DuelResult.Win : mine == theirs ? DuelResult.Draw : DuelResult.Loss;

        return new DuelDto(
            d.Id, d.Status,
            d.IsBot ? "Bramkarz-Bot 🤖" : opponent?.Nick,
            d.IsBot,
            d.CurrentRound,
            d.CurrentRound > ScoringRules.DuelRounds,
            d.RoundDeadline,
            current is not null && (isA ? current.AShot : current.BShot) is not null,
            current is not null && (isA ? current.BShot : current.AShot) is not null,
            isA ? d.ScoreA : d.ScoreB,
            isA ? d.ScoreB : d.ScoreA,
            rounds, result,
            isA ? d.PointsA : d.PointsB,
            d.Status == DuelStatus.Waiting ? d.CreatedAt + ScoringRules.DuelBotAfter : null);
    }

    private static int RandomZone() => RandomNumberGenerator.GetInt32(ScoringRules.PenaltyZones);
    private DateTime Now => clock.GetUtcNow().UtcDateTime;
}
