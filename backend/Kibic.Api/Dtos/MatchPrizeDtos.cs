using Kibic.Api.Models;

namespace Kibic.Api.Dtos;

/// <summary>Kod vouchera widzi tylko zwycięzca.</summary>
public record MatchPrizeDto(int MatchId, string MatchTitle, CardMode Mode, int Rank, string Title, string Emoji, Guid UserId, string Nick, int Points, bool Mine, string? Code, DateTime CreatedAt);
