namespace Kibic.Api.Models;

/// <summary>Kanapowy pokój: znajomi oglądają mecz razem (każdy u siebie), czatują i porównują punkty z karty meczowej.</summary>
public class WatchRoom
{
    public int Id { get; set; }
    public int MatchId { get; set; }
    public Match Match { get; set; } = null!;
    public required string Name { get; set; }
    public required string Code { get; set; }
    public Guid OwnerId { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<WatchRoomMember> Members { get; set; } = [];
}

public class WatchRoomMember
{
    public int RoomId { get; set; }
    public WatchRoom Room { get; set; } = null!;
    public Guid UserId { get; set; }
    public AppUser User { get; set; } = null!;
    public DateTime JoinedAt { get; set; }
}

public class WatchRoomMessage
{
    public long Id { get; set; }
    public int RoomId { get; set; }
    public Guid UserId { get; set; }
    public AppUser User { get; set; } = null!;
    public required string Text { get; set; }
    public DateTime CreatedAt { get; set; }
}
