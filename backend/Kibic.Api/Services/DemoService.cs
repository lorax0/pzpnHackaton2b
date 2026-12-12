using System.Security.Cryptography;
using Kibic.Api.Data;
using Kibic.Api.Infrastructure;
using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Services;

public interface IDemoService
{
    /// <summary>
    /// Wypełnia aplikację kibicami demo: awatary, profile, historia z rozliczonego meczu
    /// oraz karty (check-in + typy) na wskazany mecz przed pierwszym gwizdkiem.
    /// </summary>
    Task<int> SeedFansAsync(int matchId, CancellationToken ct);
}

public class DemoService(AppDbContext db, IPointsService points, TimeProvider clock) : IDemoService
{
    private static readonly (string Nick, int BirthYear, string City)[] Fans =
    [
        ("Ultras_Wawa", 1996, "Warszawa"), ("Gosia_z_B12", 2001, "Warszawa"), ("KanapowyKról", 1988, "Kraków"),
        ("TypującyTata", 1979, "Poznań"), ("Lewy_Fan_9", 2004, "Gdańsk"), ("BiałoCzerwona", 1999, "Wrocław"),
        ("StaryKibol", 1965, "Łódź"), ("Zosia_Gol", 2007, "Warszawa"), ("Bramkarz_Marek", 1992, "Lublin"),
        ("Orlik_Team", 1985, "Katowice"), ("Szalikowiec", 1990, "Warszawa"), ("NocnyMarek", 1998, "Szczecin")
    ];

    public async Task<int> SeedFansAsync(int matchId, CancellationToken ct)
    {
        var match = await db.Matches.FirstOrDefaultAsync(m => m.Id == matchId, ct)
                    ?? throw AppException.NotFound("Nie ma takiego meczu.");
        if (match.Status != MatchStatus.Scheduled)
            throw AppException.Conflict("Kibiców demo można dodać tylko przed pierwszym gwizdkiem.");

        var players = await db.Players
            .Where(p => p.TeamId == match.HomeTeamId || p.TeamId == match.AwayTeamId)
            .Where(p => p.Position == "NA" || p.Position == "PO")
            .Select(p => p.Id).ToListAsync(ct);
        var past = await db.Matches.Where(m => m.Status == MatchStatus.Settled).OrderBy(m => m.KickoffAt).ToListAsync(ct);
        var now = clock.GetUtcNow().UtcDateTime;
        var created = 0;

        foreach (var (nick, year, city) in Fans)
        {
            var user = await db.Users.FirstOrDefaultAsync(u => u.Nick == nick, ct);
            if (user is null)
            {
                user = new AppUser { Nick = nick, BirthYear = year, City = city };
                db.Users.Add(user);
                db.Avatars.Add(RandomAvatar(user));

                // Historia: rozliczone mecze z punktami (pamiątki + ranking sezonu).
                foreach (var m in past)
                {
                    var stadium = Roll(2);
                    var pts = (stadium ? ScoringRules.CheckInStadium : ScoringRules.CheckInCouch) + 75 * RandomNumberGenerator.GetInt32(0, 6);
                    db.MatchCards.Add(new MatchCard
                    {
                        User = user, MatchId = m.Id, Mode = stadium ? CardMode.Stadium : CardMode.Couch,
                        CheckedInAt = m.KickoffAt.AddMinutes(-30), Sector = stadium ? $"B{RandomNumberGenerator.GetInt32(1, 30)}" : null,
                        Points = pts, SettledAt = m.FinishedAt ?? m.KickoffAt.AddHours(2)
                    });
                    points.Award(user, pts, "Karta meczowa (historia demo)", m.Id);
                }
                created++;
            }

            if (await db.MatchCards.AnyAsync(c => c.UserId == user.Id && c.MatchId == matchId, ct)) continue;

            var atStadium = Roll(3) || Roll(3);
            var card = new MatchCard
            {
                User = user, MatchId = matchId,
                Mode = atStadium ? CardMode.Stadium : CardMode.Couch,
                CheckedInAt = now, Sector = atStadium ? $"B{RandomNumberGenerator.GetInt32(1, 30)}" : null,
                Points = atStadium ? ScoringRules.CheckInStadium : ScoringRules.CheckInCouch
            };
            points.Award(user, card.Points, atStadium ? "Check-in na stadionie" : "Check-in przed TV", matchId);

            var home = RandomNumberGenerator.GetInt32(0, 4);
            var away = RandomNumberGenerator.GetInt32(0, 3);
            card.Predictions.AddRange(
            [
                new Prediction { Type = PredictionType.Winner, Outcome = home > away ? MatchOutcome.Home : home < away ? MatchOutcome.Away : MatchOutcome.Draw, ClientCreatedAt = now },
                new Prediction { Type = PredictionType.ExactScore, HomeGoals = home, AwayGoals = away, ClientCreatedAt = now },
                new Prediction { Type = PredictionType.FirstScorer, PlayerId = players[RandomNumberGenerator.GetInt32(players.Count)], ClientCreatedAt = now }
            ]);
            db.MatchCards.Add(card);
        }

        await db.SaveChangesAsync(ct);
        return created;
    }

    private static bool Roll(int oneIn) => RandomNumberGenerator.GetInt32(oneIn) == 0;

    private static Avatar RandomAvatar(AppUser user)
    {
        string[] skins = ["#f5d0b0", "#e8b98f", "#c98e62", "#a0663f", "#6f4428"];
        string[] hair = ["#1c1c1c", "#4a2f1b", "#8a5a2b", "#d9b36c", "#b0b0b0"];
        string[] builds = ["slim", "regular", "broad"];
        return new Avatar
        {
            User = user,
            StandName = "Stand Orange AI · Brama 1",
            ScannedAt = DateTime.UtcNow,
            HeightCm = 160 + RandomNumberGenerator.GetInt32(36),
            Build = builds[RandomNumberGenerator.GetInt32(builds.Length)],
            SkinTone = skins[RandomNumberGenerator.GetInt32(skins.Length)],
            HairColor = hair[RandomNumberGenerator.GetInt32(hair.Length)],
            JerseyName = new string(user.Nick.Where(char.IsLetter).Take(10).ToArray()).ToUpperInvariant(),
            JerseyNumber = RandomNumberGenerator.GetInt32(1, 100),
            AwayKit = Roll(3),
            Scarf = !Roll(3),
            FacePaint = Roll(2),
            Cap = Roll(3)
        };
    }
}
