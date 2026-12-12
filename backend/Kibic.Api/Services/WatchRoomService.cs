using System.Security.Cryptography;
using System.Text.RegularExpressions;
using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IWatchRoomService
{
    Task<IReadOnlyList<WatchRoomSummaryDto>> MineAsync(Guid me, int matchId, CancellationToken ct);
    Task<WatchRoomDto> CreateAsync(Guid me, int matchId, string name, CancellationToken ct);
    Task<WatchRoomInviteDto> InviteAsync(Guid me, string code, CancellationToken ct);
    Task<WatchRoomDto> JoinAsync(Guid me, string code, CancellationToken ct);
    Task<WatchRoomDto> GetAsync(Guid me, int roomId, long afterMessageId, CancellationToken ct);
    Task<RoomMessageDto> SendAsync(Guid me, int roomId, string text, CancellationToken ct);
    Task LeaveAsync(Guid me, int roomId, CancellationToken ct);
}

/// <summary>
/// Pokoje kanapowe. Czat odpytywany przyrostowo (?after=ostatnie id) — mało danych, działa przy słabym zasięgu.
/// </summary>
public partial class WatchRoomService(AppDbContext db, TimeProvider clock) : IWatchRoomService
{
    public const int MaxMembers = 12;
    private const int MaxRoomsPerMatch = 3;
    private const int PageSize = 60;
    private static readonly TimeSpan MinGap = TimeSpan.FromMilliseconds(800);
    private const string CodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public async Task<IReadOnlyList<WatchRoomSummaryDto>> MineAsync(Guid me, int matchId, CancellationToken ct) =>
        await db.WatchRoomMembers.AsNoTracking()
            .Where(m => m.UserId == me && m.Room.MatchId == matchId)
            .OrderBy(m => m.JoinedAt)
            .Select(m => new WatchRoomSummaryDto(m.Room.Id, m.Room.MatchId, m.Room.Name, m.Room.Code, m.Room.Members.Count))
            .ToListAsync(ct);

    public async Task<WatchRoomDto> CreateAsync(Guid me, int matchId, string name, CancellationToken ct)
    {
        name = (name ?? "").Trim();
        if (name.Length is < 3 or > 40) throw AppException.BadRequest("Nazwa pokoju musi mieć 3–40 znaków.");
        var match = await db.Matches.AsNoTracking().FirstOrDefaultAsync(m => m.Id == matchId, ct)
                    ?? throw AppException.NotFound("Nie ma takiego meczu.");
        if (match.Status == MatchStatus.Settled) throw AppException.Conflict("Mecz jest już rozliczony.");
        await EnsureRoomLimitAsync(me, matchId, ct);

        for (var attempt = 0; ; attempt++)
        {
            var room = new WatchRoom { MatchId = matchId, Name = name, Code = NewCode(), OwnerId = me, CreatedAt = Now };
            room.Members.Add(new WatchRoomMember { UserId = me, JoinedAt = Now });
            db.WatchRooms.Add(room);
            try
            {
                await db.SaveChangesAsync(ct);
                return await GetAsync(me, room.Id, 0, ct);
            }
            catch (DbUpdateException) when (attempt < 5)
            {
                db.ChangeTracker.Clear(); // kolizja kodu — losujemy ponownie
            }
        }
    }

    public async Task<WatchRoomInviteDto> InviteAsync(Guid me, string code, CancellationToken ct)
    {
        var room = await FindByCodeAsync(code, ct);
        var count = await db.WatchRoomMembers.CountAsync(m => m.RoomId == room.Id, ct);
        var member = await db.WatchRoomMembers.AnyAsync(m => m.RoomId == room.Id && m.UserId == me, ct);
        var owner = await db.Users.Where(u => u.Id == room.OwnerId).Select(u => u.Nick).FirstOrDefaultAsync(ct) ?? "?";
        return new WatchRoomInviteDto(room.Id, room.Name, room.MatchId, $"{room.Match.HomeTeam.Name} – {room.Match.AwayTeam.Name}",
            owner, count, count >= MaxMembers, member);
    }

    public async Task<WatchRoomDto> JoinAsync(Guid me, string code, CancellationToken ct)
    {
        var room = await FindByCodeAsync(code, ct);
        if (await db.WatchRoomMembers.AnyAsync(m => m.RoomId == room.Id && m.UserId == me, ct))
            return await GetAsync(me, room.Id, 0, ct);
        await EnsureRoomLimitAsync(me, room.MatchId, ct);

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.WatchRooms.FromSqlInterpolated($"SELECT * FROM \"WatchRooms\" WHERE \"Id\" = {room.Id} FOR UPDATE").ToListAsync(ct);
        if (await db.WatchRoomMembers.CountAsync(m => m.RoomId == room.Id, ct) >= MaxMembers)
            throw AppException.Conflict($"Pokój jest pełny (maks. {MaxMembers} osób).");
        db.WatchRoomMembers.Add(new WatchRoomMember { RoomId = room.Id, UserId = me, JoinedAt = Now });
        try
        {
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        }
        catch (DbUpdateException)
        {
            // równoległe dołączenie tego samego kibica
        }
        return await GetAsync(me, room.Id, 0, ct);
    }

    public async Task<WatchRoomDto> GetAsync(Guid me, int roomId, long afterMessageId, CancellationToken ct)
    {
        var room = await db.WatchRooms.AsNoTracking().FirstOrDefaultAsync(r => r.Id == roomId, ct);
        if (room is null || !await db.WatchRoomMembers.AnyAsync(m => m.RoomId == roomId && m.UserId == me, ct))
            throw AppException.NotFound("Nie ma takiego pokoju.");

        var members = await db.WatchRoomMembers.AsNoTracking().Where(m => m.RoomId == roomId)
            .Select(m => new
            {
                m.UserId, m.User.Nick, m.User.PhotoUpdatedAt,
                Card = db.MatchCards.Where(c => c.UserId == m.UserId && c.MatchId == room.MatchId)
                    .Select(c => new { c.Points, c.CheckedInAt }).FirstOrDefault()
            })
            .ToListAsync(ct);

        var query = db.WatchRoomMessages.AsNoTracking().Where(x => x.RoomId == roomId);
        query = afterMessageId > 0
            ? query.Where(x => x.Id > afterMessageId).OrderBy(x => x.Id).Take(PageSize)
            : query.OrderByDescending(x => x.Id).Take(PageSize);
        var messages = (await query.Select(x => new { x.Id, x.UserId, x.User.Nick, x.User.PhotoUpdatedAt, x.Text, x.CreatedAt }).ToListAsync(ct))
            .OrderBy(x => x.Id)
            .Select(x => new RoomMessageDto(x.Id, x.UserId, x.Nick, Mappings.PhotoUrl(x.UserId, x.PhotoUpdatedAt), x.Text, x.CreatedAt))
            .ToList();

        return new WatchRoomDto(room.Id, room.MatchId, room.Name, room.Code,
            members.Select(m => new WatchRoomMemberDto(m.UserId, m.Nick, Mappings.PhotoUrl(m.UserId, m.PhotoUpdatedAt), m.Card?.Points ?? 0,
                    m.Card?.CheckedInAt is not null, m.UserId == room.OwnerId))
                .OrderByDescending(m => m.Points).ThenBy(m => m.Nick).ToList(),
            messages);
    }

    public async Task<RoomMessageDto> SendAsync(Guid me, int roomId, string text, CancellationToken ct)
    {
        text = WhiteSpace().Replace((text ?? "").Trim(), " ");
        if (text.Length is < 1 or > 200) throw AppException.BadRequest("Wiadomość: 1–200 znaków.");
        if (!await db.WatchRoomMembers.AnyAsync(m => m.RoomId == roomId && m.UserId == me, ct))
            throw AppException.NotFound("Nie ma takiego pokoju.");
        var last = await db.WatchRoomMessages.Where(x => x.RoomId == roomId && x.UserId == me)
            .OrderByDescending(x => x.Id).Select(x => (DateTime?)x.CreatedAt).FirstOrDefaultAsync(ct);
        if (last is { } t && Now - t < MinGap) throw AppException.Conflict("Zwolnij trochę 🙂");

        var msg = new WatchRoomMessage { RoomId = roomId, UserId = me, Text = Censor(text), CreatedAt = Now };
        db.WatchRoomMessages.Add(msg);
        await db.SaveChangesAsync(ct);
        var user = await db.Users.AsNoTracking().Where(u => u.Id == me).Select(u => new { u.Nick, u.PhotoUpdatedAt }).FirstAsync(ct);
        return new RoomMessageDto(msg.Id, me, user.Nick, Mappings.PhotoUrl(me, user.PhotoUpdatedAt), msg.Text, msg.CreatedAt);
    }

    public async Task LeaveAsync(Guid me, int roomId, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var room = await db.WatchRooms.FromSqlInterpolated($"SELECT * FROM \"WatchRooms\" WHERE \"Id\" = {roomId} FOR UPDATE").FirstOrDefaultAsync(ct);
        if (room is null || await db.WatchRoomMembers.Where(m => m.RoomId == roomId && m.UserId == me).ExecuteDeleteAsync(ct) == 0)
            throw AppException.NotFound("Nie ma takiego pokoju.");
        var next = await db.WatchRoomMembers.Where(m => m.RoomId == roomId).OrderBy(m => m.JoinedAt).Select(m => (Guid?)m.UserId).FirstOrDefaultAsync(ct);
        if (next is null) db.WatchRooms.Remove(room);
        else if (room.OwnerId == me) room.OwnerId = next.Value;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    private async Task EnsureRoomLimitAsync(Guid me, int matchId, CancellationToken ct)
    {
        if (await db.WatchRoomMembers.CountAsync(m => m.UserId == me && m.Room.MatchId == matchId, ct) >= MaxRoomsPerMatch)
            throw AppException.Conflict($"Możesz być w maks. {MaxRoomsPerMatch} pokojach na mecz.");
    }

    private async Task<WatchRoom> FindByCodeAsync(string code, CancellationToken ct)
    {
        code = (code ?? "").Trim().ToUpperInvariant();
        return await db.WatchRooms.AsNoTracking().Include(r => r.Match).ThenInclude(m => m.HomeTeam).Include(r => r.Match).ThenInclude(m => m.AwayTeam)
                   .FirstOrDefaultAsync(r => r.Code == code, ct)
               ?? throw AppException.NotFound("Nie ma pokoju z takim kodem.");
    }

    /// <summary>Prosty filtr wulgaryzmów — aplikacja jest też dla rodzin z dziećmi.</summary>
    private static string Censor(string text) => Profanity().Replace(text, m => m.Value[0] + new string('*', m.Value.Length - 1));

    private static string NewCode() =>
        string.Create(6, 0, (span, _) =>
        {
            for (var i = 0; i < span.Length; i++) span[i] = CodeAlphabet[RandomNumberGenerator.GetInt32(CodeAlphabet.Length)];
        });

    [GeneratedRegex(@"\s+")]
    private static partial Regex WhiteSpace();

    [GeneratedRegex(@"\b\w*(kurw|jeb|chuj|huj|pierdol|pierdal|pizd|skurwy|cwel|dziwk)\w*", RegexOptions.IgnoreCase)]
    private static partial Regex Profanity();
}
