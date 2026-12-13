using System.Security.Cryptography;
using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IStandArenaService
{
    // Telefon kibica
    Task<StandArenaDto> JoinAsync(Guid userId, string code, CancellationToken ct);
    Task<StandArenaDto> GetForUserAsync(Guid userId, string code, CancellationToken ct);

    // Ekran standu
    Task<StandArenaDto> CreateAsync(string standName, CancellationToken ct);
    Task<StandArenaDto> GetAsync(string code, CancellationToken ct);
    Task<StandArenaDto> RemovePlayerAsync(string code, int slot, CancellationToken ct);
    Task<StandArenaDto> StartAsync(string code, CancellationToken ct);
    Task<StandArenaDto> FinishAsync(string code, int score1, int score2, CancellationToken ct);
    Task<StandArenaDto> RematchAsync(string code, CancellationToken ct);
}

/// <summary>
/// Arena na standzie: lobby z kodem QR, dwa miejsca (lewa i prawa strona boiska), mecz 60 s na ekranie standu.
/// Wolne miejsce stand może zająć „gościem” — wtedy nagrodę dostaje tylko zalogowany kibic.
/// Wynik podaje stand (zaufane urządzenie z kluczem), ale serwer i tak pilnuje czasu meczu, zakresu goli i dziennego limitu.
/// </summary>
public class StandArenaService(AppDbContext db, IPointsService points, TimeProvider clock) : IStandArenaService
{
    private static readonly TimeSpan LobbyTtl = TimeSpan.FromMinutes(15);
    private static readonly TimeZoneInfo Poland = TimeZoneInfo.FindSystemTimeZoneById("Europe/Warsaw");
    private DateTime Now => clock.GetUtcNow().UtcDateTime;
    private DateOnly Today => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), Poland).DateTime);

    public async Task<StandArenaDto> JoinAsync(Guid userId, string code, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var m = await LockAsync(code, ct);
        if (m.Player1Id != userId && m.Player2Id != userId)
        {
            if (State(m) == StandArenaState.Expired) throw AppException.Conflict("Kod areny wygasł — zeskanuj nowy z ekranu standu.");
            if (m.StartedAt is not null) throw AppException.Conflict("Ten mecz już trwa — poczekaj na następny.");
            if (m.Player1Id is null) m.Player1Id = userId;
            else if (m.Player2Id is null) m.Player2Id = userId;
            else throw AppException.Conflict("Oba miejsca są zajęte — poczekaj na następny mecz.");
            m.ExpiresAt = Now + LobbyTtl;
            await db.SaveChangesAsync(ct);
        }
        await tx.CommitAsync(ct);
        return await ToDtoAsync(m.Code, userId, ct);
    }

    public Task<StandArenaDto> GetForUserAsync(Guid userId, string code, CancellationToken ct) => ToDtoAsync(code, userId, ct);

    public async Task<StandArenaDto> CreateAsync(string standName, CancellationToken ct)
    {
        var m = NewMatch(standName);
        db.StandArenaMatches.Add(m);
        await db.SaveChangesAsync(ct);
        return await ToDtoAsync(m.Code, null, ct);
    }

    public Task<StandArenaDto> GetAsync(string code, CancellationToken ct) => ToDtoAsync(code, null, ct);

    public async Task<StandArenaDto> RemovePlayerAsync(string code, int slot, CancellationToken ct)
    {
        var m = await FindAsync(code, ct);
        if (m.StartedAt is not null) throw AppException.Conflict("Mecz już wystartował.");
        if (slot == 1) m.Player1Id = null;
        else if (slot == 2) m.Player2Id = null;
        else throw AppException.BadRequest("Miejsce 1 albo 2.");
        await db.SaveChangesAsync(ct);
        return await ToDtoAsync(m.Code, null, ct);
    }

    public async Task<StandArenaDto> StartAsync(string code, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var m = await LockAsync(code, ct);
        if (m.FinishedAt is not null) throw AppException.Conflict("Ten mecz jest już rozegrany.");
        if (m.StartedAt is null)
        {
            if (State(m) == StandArenaState.Expired) throw AppException.Conflict("Lobby wygasło — utwórz nowe.");
            m.StartedAt = Now;
            await db.SaveChangesAsync(ct);
        }
        await tx.CommitAsync(ct);
        return await ToDtoAsync(m.Code, null, ct);
    }

    public async Task<StandArenaDto> FinishAsync(string code, int score1, int score2, CancellationToken ct)
    {
        if (score1 is < 0 or > ScoringRules.HeadballMaxGoals || score2 is < 0 or > ScoringRules.HeadballMaxGoals)
            throw AppException.BadRequest("Nieprawdopodobny wynik.");

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var m = await LockAsync(code, ct);
        if (m.StartedAt is not { } started) throw AppException.Conflict("Mecz nie wystartował.");
        if (m.FinishedAt is not null) { await tx.CommitAsync(ct); return await ToDtoAsync(m.Code, null, ct); }
        var elapsed = Now - started;
        if (elapsed < ScoringRules.StandArenaDuration - TimeSpan.FromSeconds(3)) throw AppException.Conflict("Mecz jeszcze trwa.");
        var expired = elapsed > TimeSpan.FromMinutes(15);

        m.FinishedAt = Now;
        m.Score1 = score1;
        m.Score2 = score2;

        // Blokady kibiców w stałej kolejności — dwa standy nie zakleszczą się na tych samych graczach.
        var ids = new[] { m.Player1Id, m.Player2Id }.OfType<Guid>().Distinct().Order().ToArray();
        foreach (var id in ids)
        {
            var user = await db.Users.FromSqlInterpolated($"SELECT * FROM \"Users\" WHERE \"Id\" = {id} FOR UPDATE").FirstAsync(ct);
            var rewardedToday = await db.StandArenaMatches.CountAsync(x => x.Id != m.Id && x.Date == m.Date &&
                ((x.Player1Id == id && x.Points1 > 0) || (x.Player2Id == id && x.Points2 > 0)), ct);
            if (expired || rewardedToday >= ScoringRules.StandArenaRewardedPerDay) continue;

            var (mine, theirs) = m.Player1Id == id ? (score1, score2) : (score2, score1);
            var pts = ScoringRules.StandArenaPoints(mine, theirs);
            if (m.Player1Id == id) m.Points1 = pts; else m.Points2 = pts;
            points.Award(user, pts, $"Arena na standzie {mine}:{theirs}");
        }
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return await ToDtoAsync(m.Code, null, ct);
    }

    public async Task<StandArenaDto> RematchAsync(string code, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var m = await LockAsync(code, ct);
        if (m.NextCode is { } existing) { await tx.CommitAsync(ct); return await ToDtoAsync(existing, null, ct); }
        if (m.FinishedAt is null) throw AppException.Conflict("Najpierw dokończ mecz.");
        var next = NewMatch(m.StandName);
        next.Player1Id = m.Player1Id;
        next.Player2Id = m.Player2Id;
        db.StandArenaMatches.Add(next);
        m.NextCode = next.Code;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return await ToDtoAsync(next.Code, null, ct);
    }

    private StandArenaMatch NewMatch(string standName) => new()
    {
        Code = RandomNumberGenerator.GetString("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 6),
        StandName = string.IsNullOrWhiteSpace(standName) ? "Stand Orange AI" : standName.Trim()[..Math.Min(60, standName.Trim().Length)],
        CreatedAt = Now,
        ExpiresAt = Now + LobbyTtl,
        Date = Today,
    };

    private StandArenaState State(StandArenaMatch m) =>
        m.FinishedAt is not null ? StandArenaState.Finished
        : m.StartedAt is not null ? StandArenaState.Playing
        : m.ExpiresAt < Now ? StandArenaState.Expired
        : StandArenaState.Lobby;

    private static string Normalize(string code) => (code ?? "").Trim().ToUpperInvariant();

    private async Task<StandArenaMatch> FindAsync(string code, CancellationToken ct)
    {
        var c = Normalize(code);
        return await db.StandArenaMatches.FirstOrDefaultAsync(m => m.Code == c, ct)
               ?? throw AppException.NotFound("Nieznany kod areny.");
    }

    private async Task<StandArenaMatch> LockAsync(string code, CancellationToken ct)
    {
        var c = Normalize(code);
        return await db.StandArenaMatches
                   .FromSqlInterpolated($"SELECT * FROM \"StandArenaMatches\" WHERE \"Code\" = {c} FOR UPDATE")
                   .FirstOrDefaultAsync(ct)
               ?? throw AppException.NotFound("Nieznany kod areny.");
    }

    private async Task<StandArenaDto> ToDtoAsync(string code, Guid? me, CancellationToken ct)
    {
        var c = Normalize(code);
        var m = await db.StandArenaMatches.AsNoTracking()
                    .Include(x => x.Player1).Include(x => x.Player2)
                    .FirstOrDefaultAsync(x => x.Code == c, ct)
                ?? throw AppException.NotFound("Nieznany kod areny.");
        var ids = new[] { m.Player1Id, m.Player2Id }.OfType<Guid>().ToArray();
        var avatars = await db.Avatars.AsNoTracking().Where(a => ids.Contains(a.UserId)).ToDictionaryAsync(a => a.UserId, ct);

        var players = new List<StandArenaPlayerDto>();
        void Add(int slot, AppUser? u, int pts)
        {
            if (u is null) return;
            players.Add(new StandArenaPlayerDto(slot, u.Id, u.Nick,
                avatars.TryGetValue(u.Id, out var a) ? AvatarService.ToDto(a) : null, u.PhotoUrl(), pts));
        }
        Add(1, m.Player1, m.Points1);
        Add(2, m.Player2, m.Points2);

        int? mySlot = me is null ? null : m.Player1Id == me ? 1 : m.Player2Id == me ? 2 : null;
        return new StandArenaDto(m.Code, m.StandName, State(m), players, (int)ScoringRules.StandArenaDuration.TotalSeconds,
            m.StartedAt, m.Score1, m.Score2, m.NextCode, mySlot);
    }
}
