using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IMatchService
{
    Task<IReadOnlyList<MatchSummaryDto>> ListAsync(CancellationToken ct);
    Task<MatchDetailsDto> GetDetailsAsync(int id, CancellationToken ct);
    Task<Match> LoadAsync(int id, CancellationToken ct, bool tracking = false);
}

public class MatchService(AppDbContext db) : IMatchService
{
    public async Task<IReadOnlyList<MatchSummaryDto>> ListAsync(CancellationToken ct)
    {
        var matches = await db.Matches.AsNoTracking()
            .Include(m => m.HomeTeam).Include(m => m.AwayTeam)
            .OrderBy(m => m.KickoffAt)
            .ToListAsync(ct);
        return matches.Select(m => m.ToSummaryDto()).ToList();
    }

    public async Task<MatchDetailsDto> GetDetailsAsync(int id, CancellationToken ct)
    {
        var match = await LoadAsync(id, ct);
        var players = await db.Players.AsNoTracking()
            .Where(p => p.TeamId == match.HomeTeamId || p.TeamId == match.AwayTeamId)
            .ToListAsync(ct);
        return match.ToDetailsDto(players);
    }

    public async Task<Match> LoadAsync(int id, CancellationToken ct, bool tracking = false)
    {
        var query = db.Matches
            .Include(m => m.HomeTeam).Include(m => m.AwayTeam)
            .Include(m => m.MvpPlayer)
            .Include(m => m.Goals).ThenInclude(g => g.Player)
            .AsSplitQuery();
        if (!tracking) query = query.AsNoTracking();

        return await query.FirstOrDefaultAsync(m => m.Id == id, ct)
               ?? throw AppException.NotFound("Nie ma takiego meczu.");
    }
}
