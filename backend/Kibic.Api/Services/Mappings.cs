using Kibic.Api.Dtos;
using Kibic.Api.Models;

namespace Kibic.Api.Services;

public static class Mappings
{
    public static UserDto ToDto(this AppUser u) =>
        new(u.Id, u.Nick, u.Xp, u.Zety, u.BirthYear, u.City, u.CreatedAt, u.PhotoUrl());

    /// <summary>Adres portretu z wersją w query — zmiana zdjęcia omija cache przeglądarki.</summary>
    public static string? PhotoUrl(this AppUser u) => PhotoUrl(u.Id, u.PhotoUpdatedAt);

    public static string? PhotoUrl(Guid userId, DateTime? photoUpdatedAt) =>
        photoUpdatedAt is { } at ? $"/api/users/{userId}/photo?v={at.Ticks}" : null;

    public static TeamDto ToDto(this Team t) => new(t.Id, t.Name, t.ShortName, t.Color);

    public static PlayerDto ToDto(this Player p) => new(p.Id, p.Name, p.Number, p.Position, p.TeamId);

    public static GoalDto ToDto(this MatchGoal g) => new(g.Id, g.Minute, g.TeamId, g.PlayerId, g.Player?.Name, g.OwnGoal);

    public static MatchSummaryDto ToSummaryDto(this Match m) => new(
        m.Id, m.HomeTeam.ToDto(), m.AwayTeam.ToDto(), m.KickoffAt, m.Competition, m.StadiumName,
        m.Status, m.HomeScore, m.AwayScore);

    public static MatchDetailsDto ToDetailsDto(this Match m, IEnumerable<Player> players)
    {
        var list = players.OrderBy(p => p.Number).ToList();
        return new MatchDetailsDto(
            m.Id, m.HomeTeam.ToDto(), m.AwayTeam.ToDto(), m.KickoffAt, m.Competition, m.StadiumName,
            m.Status, m.HomeScore, m.AwayScore, m.HalfTimeHomeScore, m.HalfTimeAwayScore,
            m.MvpPlayer?.ToDto(),
            m.Goals.OrderBy(g => g.Minute).ThenBy(g => g.Id).Select(g => g.ToDto()).ToList(),
            list.Where(p => p.TeamId == m.HomeTeamId).Select(p => p.ToDto()).ToList(),
            list.Where(p => p.TeamId == m.AwayTeamId).Select(p => p.ToDto()).ToList());
    }

    public static PredictionDto ToDto(this Prediction p) => new(
        p.Id, p.Type, p.Outcome, p.HomeGoals, p.AwayGoals, p.PlayerId, p.Player?.Name, p.Points, p.ClientCreatedAt);

    public static PointTransactionDto ToDto(this PointTransaction t) =>
        new(t.Id, t.Xp, t.Zety, t.Reason, t.MatchId, t.CreatedAt);
}
