namespace Kibic.Api.Dtos;

public record LoginRequest(string Nick);

public record UpdateProfileRequest(int? BirthYear, string? City);

public record UserDto(Guid Id, string Nick, int Xp, int Zety, int? BirthYear, string? City, DateTime CreatedAt, string? PhotoUrl);
