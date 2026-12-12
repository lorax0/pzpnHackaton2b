namespace Kibic.Api.Models;

public class Match
{
    public int Id { get; set; }

    public int HomeTeamId { get; set; }
    public Team HomeTeam { get; set; } = null!;
    public int AwayTeamId { get; set; }
    public Team AwayTeam { get; set; } = null!;

    public DateTime KickoffAt { get; set; }
    public required string Competition { get; set; }

    public required string StadiumName { get; set; }
    public double StadiumLat { get; set; }
    public double StadiumLng { get; set; }

    /// <summary>Statyczny kod z biletu / bramek stadionu.</summary>
    public required string StadiumCode { get; set; }
    /// <summary>Sekret do generowania rotujących kodów TV.</summary>
    public required string TvSecret { get; set; }

    public MatchStatus Status { get; set; } = MatchStatus.Scheduled;
    public DateTime? StartedAt { get; set; }
    public DateTime? HalfTimeAt { get; set; }
    public DateTime? SecondHalfAt { get; set; }
    public DateTime? FinishedAt { get; set; }

    public int HomeScore { get; set; }
    public int AwayScore { get; set; }
    public int? HalfTimeHomeScore { get; set; }
    public int? HalfTimeAwayScore { get; set; }

    public int? MvpPlayerId { get; set; }
    public Player? MvpPlayer { get; set; }

    public List<MatchGoal> Goals { get; set; } = [];
    public List<MatchCard> Cards { get; set; } = [];
}
