namespace Kibic.Api.Models;

/// <summary>Głosowanie kibiców (np. piosenka po golu, gol miesiąca) — realny wpływ na otoczkę meczu.</summary>
public class FanPoll
{
    public int Id { get; set; }
    public FanPollKind Kind { get; set; }
    public required string Question { get; set; }
    public List<string> Options { get; set; } = [];
    public DateTime CreatedAt { get; set; }
    public DateTime ClosesAt { get; set; }
    public List<FanPollVote> Votes { get; set; } = [];
}

public class FanPollVote
{
    public int Id { get; set; }
    public int PollId { get; set; }
    public Guid UserId { get; set; }
    public int Option { get; set; }
    public DateTime CreatedAt { get; set; }
}
