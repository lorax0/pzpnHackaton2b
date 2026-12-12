using Kibic.Api.Data;
using Kibic.Api.Dtos;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IQuizService
{
    Task<QuizStateDto> GetTodayAsync(Guid userId, CancellationToken ct);
    Task<QuizStateDto> StartAsync(Guid userId, CancellationToken ct);
    Task<QuizStateDto> GuessAsync(Guid userId, int playerId, CancellationToken ct);
    Task<IReadOnlyList<QuizPlayerOptionDto>> PlayersAsync(CancellationToken ct);
}

/// <summary>
/// Codzienne "Kto to?": zgadnij piłkarza. Każda błędna odpowiedź odsłania kolejną podpowiedź.
/// Anty-cheat: podpowiedzi odsłania serwer, a na każdą jest 15 s liczone po stronie serwera —
/// za mało, żeby googlować.
/// </summary>
public class QuizService(AppDbContext db, IPointsService points, TimeProvider clock) : IQuizService
{
    private static readonly TimeZoneInfo Poland = TimeZoneInfo.FindSystemTimeZoneById("Europe/Warsaw");

    public async Task<QuizStateDto> GetTodayAsync(Guid userId, CancellationToken ct)
    {
        var attempt = await LoadAsync(userId, ct);
        int? bonus = null;
        if (attempt is not null && TryExpire(attempt, out bonus))
            await db.SaveChangesAsync(ct);
        return await ToDtoAsync(userId, attempt, bonus, ct);
    }

    public async Task<QuizStateDto> StartAsync(Guid userId, CancellationToken ct)
    {
        var attempt = await LoadAsync(userId, ct);
        if (attempt is null)
        {
            attempt = new QuizAttempt
            {
                UserId = userId,
                Date = Today,
                PlayerId = await DailyPlayerIdAsync(ct),
                StageStartedAt = Now
            };
            db.QuizAttempts.Add(attempt);
            await db.SaveChangesAsync(ct);
            attempt = await LoadAsync(userId, ct);
        }
        return await ToDtoAsync(userId, attempt, null, ct);
    }

    public async Task<QuizStateDto> GuessAsync(Guid userId, int playerId, CancellationToken ct)
    {
        var attempt = await LoadAsync(userId, ct) ?? throw AppException.Conflict("Najpierw rozpocznij quiz.");
        if (attempt.FinishedAt is not null) throw AppException.Conflict("Dzisiejszy quiz już rozegrany. Wróć jutro!");
        if (!await db.Players.AnyAsync(p => p.Id == playerId, ct)) throw AppException.BadRequest("Nie ma takiego zawodnika.");

        if (!TryExpire(attempt, out var bonus))
        {
            attempt.Guesses.Add(playerId);
            if (playerId == attempt.PlayerId)
            {
                attempt.Correct = true;
                attempt.Points = ScoringRules.QuizPoints[attempt.HintsRevealed - 1];
                bonus = Finish(attempt);
            }
            else if (attempt.HintsRevealed >= ScoringRules.QuizPoints.Length)
            {
                attempt.Correct = false;
                bonus = Finish(attempt);
            }
            else
            {
                attempt.HintsRevealed++;
                attempt.StageStartedAt = Now;
            }
        }

        await db.SaveChangesAsync(ct);
        return await ToDtoAsync(userId, attempt, bonus, ct);
    }

    public async Task<IReadOnlyList<QuizPlayerOptionDto>> PlayersAsync(CancellationToken ct) =>
        await db.Players.AsNoTracking().OrderBy(p => p.Name)
            .Select(p => new QuizPlayerOptionDto(p.Id, p.Name, p.Team.Name))
            .ToListAsync(ct);

    /// <summary>Czas na bieżącą podpowiedź minął → quiz przegrany (ale seria dni się liczy).</summary>
    private bool TryExpire(QuizAttempt attempt, out int? bonus)
    {
        bonus = null;
        if (attempt.FinishedAt is not null) return false;
        if (Now - attempt.StageStartedAt <= ScoringRules.QuizStageTime + ScoringRules.QuizGrace) return false;

        attempt.Correct = false;
        bonus = Finish(attempt);
        return true;
    }

    /// <summary>Kończy podejście: punkty + aktualizacja serii dni. Zwraca bonus za serię, jeśli wpadł.</summary>
    private int? Finish(QuizAttempt attempt)
    {
        attempt.FinishedAt = Now;
        var user = attempt.User;
        points.Award(user, attempt.Points, "Quiz „Kto to?”");

        if (user.LastDailyDate == Today) return null;
        user.DailyStreak = user.LastDailyDate == Today.AddDays(-1) ? user.DailyStreak + 1 : 1;
        user.BestDailyStreak = Math.Max(user.BestDailyStreak, user.DailyStreak);
        user.LastDailyDate = Today;

        var bonus = ScoringRules.StreakBonuses.FirstOrDefault(b => b.Days == user.DailyStreak).Bonus;
        if (bonus <= 0) return null;
        points.Award(user, bonus, $"Seria {user.DailyStreak} dni z rzędu");
        return bonus;
    }

    /// <summary>Zawodnik dnia — ten sam dla wszystkich, deterministyczny po dacie.</summary>
    private async Task<int> DailyPlayerIdAsync(CancellationToken ct)
    {
        var ids = await db.Players.OrderBy(p => p.Id).Select(p => p.Id).ToListAsync(ct);
        if (ids.Count == 0) throw AppException.Conflict("Brak zawodników w bazie.");
        var seed = (uint)(Today.DayNumber * 2654435761u);
        return ids[(int)(seed % (uint)ids.Count)];
    }

    private Task<QuizAttempt?> LoadAsync(Guid userId, CancellationToken ct) =>
        db.QuizAttempts
            .Include(q => q.User)
            .Include(q => q.Player).ThenInclude(p => p.Team)
            .FirstOrDefaultAsync(q => q.UserId == userId && q.Date == Today, ct);

    private async Task<QuizStateDto> ToDtoAsync(Guid userId, QuizAttempt? a, int? bonus, CancellationToken ct)
    {
        var user = a?.User ?? await db.Users.AsNoTracking().FirstAsync(u => u.Id == userId, ct);
        // Seria "żyje", jeśli ostatni rytuał był dziś albo wczoraj.
        var streak = user.LastDailyDate is { } last && last >= Today.AddDays(-1) ? user.DailyStreak : 0;
        var max = ScoringRules.QuizPoints[0];

        if (a is null)
            return new QuizStateDto(Today, false, false, [], null, (int)ScoringRules.QuizStageTime.TotalSeconds,
                [], null, 0, null, null, streak, user.BestDailyStreak, null, max);

        var p = a.Player;
        List<QuizHintDto> all =
        [
            new("Pozycja i kadra", $"{PositionName(p.Position)} · {p.Team.Name}"),
            new("Klub", p.Club),
            new("Rok urodzenia", p.BirthYear.ToString()),
            new("Numer w kadrze", p.Number.ToString())
        ];
        var finished = a.FinishedAt is not null;
        var hints = all.Take(finished ? all.Count : a.HintsRevealed).ToList();

        var wrongIds = a.Guesses.Where(g => g != a.PlayerId).ToList();
        var names = await db.Players.Where(x => wrongIds.Contains(x.Id)).ToDictionaryAsync(x => x.Id, x => x.Name, ct);

        return new QuizStateDto(
            a.Date, true, finished, hints,
            finished ? null : a.StageStartedAt + ScoringRules.QuizStageTime,
            (int)ScoringRules.QuizStageTime.TotalSeconds,
            wrongIds.Select(id => names.GetValueOrDefault(id, "?")).ToList(),
            a.Correct, a.Points,
            finished ? p.ToDto() : null,
            finished ? p.Team.Name : null,
            streak, user.BestDailyStreak, bonus, max);
    }

    private static string PositionName(string pos) => pos switch
    {
        "BR" => "Bramkarz",
        "OB" => "Obrońca",
        "PO" => "Pomocnik",
        "NA" => "Napastnik",
        _ => pos
    };

    private DateTime Now => clock.GetUtcNow().UtcDateTime;
    private DateOnly Today => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), Poland).DateTime);
}
