using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IUserService
{
    /// <summary>Zwraca istniejącego kibica o danym nicku albo tworzy nowego.</summary>
    Task<UserDto> LoginAsync(string nick, CancellationToken ct);
    Task<UserDto?> GetAsync(Guid id, CancellationToken ct);
    Task<UserDto> UpdateProfileAsync(Guid id, UpdateProfileRequest request, CancellationToken ct);
}

public class UserService(AppDbContext db, TimeProvider clock) : IUserService
{
    public async Task<UserDto> LoginAsync(string nick, CancellationToken ct)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Nick == nick, ct);
        if (user is null)
        {
            user = new AppUser { Nick = nick };
            db.Users.Add(user);
            await db.SaveChangesAsync(ct);
        }

        return user.ToDto();
    }

    public async Task<UserDto?> GetAsync(Guid id, CancellationToken ct)
    {
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == id, ct);
        return user?.ToDto();
    }

    public async Task<UserDto> UpdateProfileAsync(Guid id, UpdateProfileRequest request, CancellationToken ct)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == id, ct)
                   ?? throw AppException.NotFound("Nie ma takiego kibica.");

        var year = clock.GetUtcNow().Year;
        if (request.BirthYear is { } by && (by < year - 110 || by > year - 5))
            throw AppException.BadRequest("Niepoprawny rok urodzenia.");

        user.BirthYear = request.BirthYear;
        user.City = string.IsNullOrWhiteSpace(request.City) ? null : request.City.Trim();
        await db.SaveChangesAsync(ct);
        return user.ToDto();
    }
}
