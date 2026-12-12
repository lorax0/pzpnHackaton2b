using Kibic.Api.Models;

namespace Kibic.Api.Dtos;

public record RewardDto(
    int Id,
    string Name,
    string Description,
    string Emoji,
    RewardCategory Category,
    string? Sponsor,
    int Cost,
    int? Stock);

public record RedemptionDto(int Id, RewardDto Reward, string Code, int Cost, DateTime CreatedAt);
