using Kibic.Api.Models;

namespace Kibic.Api.Dtos;

/// <summary>Wyniki (Votes) widać dopiero po oddaniu głosu albo po zamknięciu — żeby nie sugerować wyboru.</summary>
public record FanPollDto(
    int Id, FanPollKind Kind, string Question, IReadOnlyList<string> Options,
    IReadOnlyList<int>? Votes, int TotalVotes, int? MyVote, DateTime ClosesAt, bool Open, int? Leader);

public record VotePollRequest(int Option);

public record CreatePollRequest(FanPollKind Kind, string Question, IReadOnlyList<string> Options, int DurationHours);

public record GoalSongDto(string Title, int Votes, bool Final);
