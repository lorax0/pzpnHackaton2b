using System.Security.Cryptography;
using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface ILeagueService
{
    Task<IReadOnlyList<LeagueDto>> MineAsync(Guid me, CancellationToken ct);
    Task<LeagueDto> CreateAsync(Guid me, string name, CancellationToken ct);
    Task<LeagueInviteDto> InviteAsync(Guid me, string code, CancellationToken ct);
    Task<LeagueDto> JoinAsync(Guid me, string code, CancellationToken ct);
    Task<LeagueDto> GetAsync(Guid me, int id, CancellationToken ct);
    Task LeaveAsync(Guid me, int id, CancellationToken ct);
    Task<LeaderboardDto> LeaderboardAsync(Guid me, int id, LeaderboardMode mode, int? matchId, CancellationToken ct);
}

public class LeagueService(AppDbContext db, ILeaderboardService leaderboards, TimeProvider clock) : ILeagueService
{
    public const int MaxMembers = 50;
    public const int MaxLeaguesPerUser = 20;
    private const string CodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    public async Task<IReadOnlyList<LeagueDto>> MineAsync(Guid me, CancellationToken ct) =>
        await db.LeagueMembers.AsNoTracking()
            .Where(m => m.UserId == me)
            .OrderBy(m => m.JoinedAt)
            .Select(m => m.League)
            .Select(l => new LeagueDto(l.Id, l.Name, l.InviteCode, l.OwnerId == me, l.Owner.Nick, l.Members.Count, l.CreatedAt))
            .ToListAsync(ct);

    public async Task<LeagueDto> CreateAsync(Guid me, string name, CancellationToken ct)
    {
        name = (name ?? "").Trim();
        if (name.Length is < 3 or > 40) throw AppException.BadRequest("Nazwa ligi musi mieć 3–40 znaków.");
        await EnsureCanJoinMoreAsync(me, ct);

        var now = clock.GetUtcNow().UtcDateTime;
        for (var attempt = 0; ; attempt++)
        {
            var league = new League { Name = name, InviteCode = NewCode(), OwnerId = me, CreatedAt = now };
            league.Members.Add(new LeagueMember { UserId = me, JoinedAt = now });
            db.Leagues.Add(league);
            try
            {
                await db.SaveChangesAsync(ct);
                return await GetAsync(me, league.Id, ct);
            }
            catch (DbUpdateException) when (attempt < 5)
            {
                // Kolizja kodu zaproszenia (unikalny indeks) — losujemy jeszcze raz.
                db.ChangeTracker.Clear();
            }
        }
    }

    public async Task<LeagueInviteDto> InviteAsync(Guid me, string code, CancellationToken ct)
    {
        var league = await FindByCodeAsync(code, ct);
        var count = await db.LeagueMembers.CountAsync(m => m.LeagueId == league.Id, ct);
        var member = await db.LeagueMembers.AnyAsync(m => m.LeagueId == league.Id && m.UserId == me, ct);
        return new LeagueInviteDto(league.Name, league.Owner.Nick, count, count >= MaxMembers, member ? league.Id : null);
    }

    public async Task<LeagueDto> JoinAsync(Guid me, string code, CancellationToken ct)
    {
        var league = await FindByCodeAsync(code, ct);
        if (await db.LeagueMembers.AnyAsync(m => m.LeagueId == league.Id && m.UserId == me, ct))
            return await GetAsync(me, league.Id, ct);

        await EnsureCanJoinMoreAsync(me, ct);

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        // Blokada wiersza ligi — limit członków nie przepełni się przy równoczesnym dołączaniu.
        await db.Leagues.FromSqlInterpolated($"SELECT * FROM \"Leagues\" WHERE \"Id\" = {league.Id} FOR UPDATE").ToListAsync(ct);
        if (await db.LeagueMembers.CountAsync(m => m.LeagueId == league.Id, ct) >= MaxMembers)
            throw AppException.Conflict($"Liga jest pełna (maks. {MaxMembers} osób).");

        db.LeagueMembers.Add(new LeagueMember { LeagueId = league.Id, UserId = me, JoinedAt = clock.GetUtcNow().UtcDateTime });
        try
        {
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        }
        catch (DbUpdateException)
        {
            // Równoległe dołączenie tego samego kibica — już jest w lidze.
        }
        return await GetAsync(me, league.Id, ct);
    }

    public async Task<LeagueDto> GetAsync(Guid me, int id, CancellationToken ct)
    {
        await EnsureMemberAsync(me, id, ct);
        return await db.Leagues.AsNoTracking().Where(l => l.Id == id)
            .Select(l => new LeagueDto(l.Id, l.Name, l.InviteCode, l.OwnerId == me, l.Owner.Nick, l.Members.Count, l.CreatedAt))
            .FirstAsync(ct);
    }

    public async Task LeaveAsync(Guid me, int id, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var league = await db.Leagues.FromSqlInterpolated($"SELECT * FROM \"Leagues\" WHERE \"Id\" = {id} FOR UPDATE")
                         .FirstOrDefaultAsync(ct)
                     ?? throw AppException.NotFound("Nie ma takiej ligi.");
        var membership = await db.LeagueMembers.FirstOrDefaultAsync(m => m.LeagueId == id && m.UserId == me, ct)
                         ?? throw AppException.NotFound("Nie ma takiej ligi.");
        db.LeagueMembers.Remove(membership);

        var next = await db.LeagueMembers.Where(m => m.LeagueId == id && m.UserId != me)
            .OrderBy(m => m.JoinedAt).FirstOrDefaultAsync(ct);
        if (next is null) db.Leagues.Remove(league);              // ostatni gasi światło
        else if (league.OwnerId == me) league.OwnerId = next.UserId; // właściciel → najstarszy stażem

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    public async Task<LeaderboardDto> LeaderboardAsync(Guid me, int id, LeaderboardMode mode, int? matchId, CancellationToken ct)
    {
        await EnsureMemberAsync(me, id, ct);
        var members = await db.LeagueMembers.Where(m => m.LeagueId == id).Select(m => m.UserId).ToListAsync(ct);
        return await leaderboards.ForUsersAsync(members, mode, matchId, me, ct);
    }

    private async Task<League> FindByCodeAsync(string code, CancellationToken ct)
    {
        var normalized = (code ?? "").Trim().ToUpperInvariant();
        return await db.Leagues.Include(l => l.Owner).FirstOrDefaultAsync(l => l.InviteCode == normalized, ct)
               ?? throw AppException.NotFound("Nie ma ligi z takim kodem.");
    }

    private async Task EnsureMemberAsync(Guid me, int id, CancellationToken ct)
    {
        // 404 zamiast 403 — nie zdradzamy, że liga o takim id istnieje.
        if (!await db.LeagueMembers.AnyAsync(m => m.LeagueId == id && m.UserId == me, ct))
            throw AppException.NotFound("Nie ma takiej ligi.");
    }

    private async Task EnsureCanJoinMoreAsync(Guid me, CancellationToken ct)
    {
        if (await db.LeagueMembers.CountAsync(m => m.UserId == me, ct) >= MaxLeaguesPerUser)
            throw AppException.Conflict($"Możesz należeć do maks. {MaxLeaguesPerUser} lig.");
    }

    private static string NewCode() =>
        string.Create(6, 0, (span, _) =>
        {
            for (var i = 0; i < span.Length; i++) span[i] = CodeAlphabet[RandomNumberGenerator.GetInt32(CodeAlphabet.Length)];
        });
}
