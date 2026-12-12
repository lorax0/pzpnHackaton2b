namespace Kibic.Api.Models;

/// <summary>Liga prywatna — zamknięta grupa znajomych z trybuny, pracy albo kanapy.</summary>
public class League
{
    public int Id { get; set; }
    public required string Name { get; set; }
    /// <summary>Kod zaproszenia (6 znaków, bez mylących 0/O/1/I).</summary>
    public required string InviteCode { get; set; }
    public Guid OwnerId { get; set; }
    public AppUser Owner { get; set; } = null!;
    public DateTime CreatedAt { get; set; }

    public List<LeagueMember> Members { get; set; } = [];
}

public class LeagueMember
{
    public int LeagueId { get; set; }
    public League League { get; set; } = null!;
    public Guid UserId { get; set; }
    public AppUser User { get; set; } = null!;
    public DateTime JoinedAt { get; set; }
}
