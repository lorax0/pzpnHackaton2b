using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Data;

/// <summary>Dane demo: reprezentacje, kadry i kilka meczów rozłożonych wokół "teraz".</summary>
public static class SeedData
{
    private const double NarodowyLat = 52.2395, NarodowyLng = 21.0458;

    public static async Task EnsureSeededAsync(AppDbContext db, TimeProvider clock)
    {
        await SeedRewardsAsync(db);
        if (await db.Teams.AnyAsync()) return;

        var pol = Team("Polska", "POL", "#DC143C",
            ("Łukasz Skorupski", 1, "BR", "Bologna", 1991),
            ("Marcin Bułka", 22, "BR", "Nice", 1999),
            ("Matty Cash", 2, "OB", "Aston Villa", 1997),
            ("Jan Bednarek", 5, "OB", "FC Porto", 1996),
            ("Jakub Kiwior", 14, "OB", "FC Porto", 2000),
            ("Przemysław Wiśniewski", 3, "OB", "Spezia", 1998),
            ("Nicola Zalewski", 21, "PO", "Atalanta", 2002),
            ("Bartosz Slisz", 6, "PO", "Atlanta United", 1999),
            ("Piotr Zieliński", 20, "PO", "Inter", 1994),
            ("Sebastian Szymański", 10, "PO", "Fenerbahçe", 1999),
            ("Jakub Kamiński", 13, "PO", "1. FC Köln", 2002),
            ("Kacper Urbański", 17, "PO", "Bologna", 2004),
            ("Robert Lewandowski", 9, "NA", "FC Barcelona", 1988),
            ("Krzysztof Piątek", 23, "NA", "Al-Duhail", 1995),
            ("Karol Świderski", 11, "NA", "Panathinaikos", 1997));

        var ned = Team("Holandia", "NED", "#FF6F00",
            ("Bart Verbruggen", 1, "BR", "Brighton", 2002),
            ("Denzel Dumfries", 22, "OB", "Inter", 1996),
            ("Virgil van Dijk", 4, "OB", "Liverpool", 1991),
            ("Micky van de Ven", 15, "OB", "Tottenham", 2001),
            ("Jurriën Timber", 12, "OB", "Arsenal", 2001),
            ("Frenkie de Jong", 21, "PO", "FC Barcelona", 1997),
            ("Tijjani Reijnders", 14, "PO", "Manchester City", 1998),
            ("Ryan Gravenberch", 8, "PO", "Liverpool", 2002),
            ("Xavi Simons", 7, "PO", "Tottenham", 2003),
            ("Cody Gakpo", 11, "NA", "Liverpool", 1999),
            ("Memphis Depay", 10, "NA", "Corinthians", 1994));

        var fin = Team("Finlandia", "FIN", "#003580",
            ("Lukas Hrádecký", 1, "BR", "AS Monaco", 1989),
            ("Robert Ivanov", 4, "OB", "Asteras Tripolis", 1994),
            ("Arttu Hoskonen", 5, "OB", "Cracovia", 1997),
            ("Jere Uronen", 18, "OB", "Charlotte FC", 1994),
            ("Glen Kamara", 6, "PO", "Rennes", 1995),
            ("Robin Lod", 8, "PO", "Chicago Fire", 1993),
            ("Kaan Kairinen", 16, "PO", "Sparta Praga", 1998),
            ("Oliver Antman", 7, "PO", "Rangers", 2001),
            ("Benjamin Källman", 9, "NA", "Hannover 96", 1998),
            ("Joel Pohjanpalo", 20, "NA", "Palermo", 1994),
            ("Teemu Pukki", 10, "NA", "HJK Helsinki", 1990));

        var mlt = Team("Malta", "MLT", "#CF142B",
            ("Henry Bonello", 1, "BR", "Sliema Wanderers", 1988),
            ("Steve Borg", 5, "OB", "Aris Limassol", 1988),
            ("Teddy Teuma", 10, "PO", "Reims", 1993),
            ("Matthew Guillaumier", 8, "PO", "Hibernians", 1998),
            ("Paul Mbong", 11, "NA", "Birkirkara", 2001),
            ("Jodi Jones", 7, "NA", "Notts County", 1997));

        db.Teams.AddRange(pol, ned, fin, mlt);

        var now = clock.GetUtcNow().UtcDateTime;
        var past = Match(mlt, pol, now.AddDays(-30), "Eliminacje MŚ 2026", "Ta' Qali National Stadium", 35.8947, 14.4153);
        past.Status = MatchStatus.Finished;
        past.StartedAt = past.KickoffAt;
        past.HalfTimeAt = past.KickoffAt.AddMinutes(47);
        past.SecondHalfAt = past.KickoffAt.AddMinutes(62);
        past.FinishedAt = past.KickoffAt.AddMinutes(110);
        past.HalfTimeHomeScore = 0;
        past.HalfTimeAwayScore = 1;
        Goal(past, pol, pol.Players.Single(p => p.Number == 9), 27);
        Goal(past, pol, pol.Players.Single(p => p.Number == 10), 74);
        past.Status = MatchStatus.Settled;

        db.Matches.AddRange(
            past,
            Match(pol, ned, now.AddHours(2), "Liga Narodów", "PGE Narodowy", NarodowyLat, NarodowyLng),
            Match(pol, fin, now.AddDays(7), "Eliminacje Euro 2028", "PGE Narodowy", NarodowyLat, NarodowyLng));

        await db.SaveChangesAsync();
    }

    private static async Task SeedRewardsAsync(AppDbContext db)
    {
        if (await db.Rewards.AnyAsync()) return;

        db.Rewards.AddRange(
            Reward("Kawa na stadionie", "Dowolna kawa w strefie gastro na meczu.", "☕", RewardCategory.Stadium, 300, "Orange"),
            Reward("Zestaw kibica", "Hot-dog + napój w przerwie meczu.", "🌭", RewardCategory.Stadium, 600, null),
            Reward("Zwiedzanie szatni", "Wycieczka po szatni i tunelu przed meczem.", "🚪", RewardCategory.Stadium, 4000, null, 20),
            Reward("Bilet VIP", "Miejsce w loży VIP na najbliższy mecz u siebie.", "🎟️", RewardCategory.Stadium, 6000, null, 10),
            Reward("Wyjście na murawę", "Wyprowadź piłkarzy na boisko przed hymnem.", "🏟️", RewardCategory.Stadium, 12000, null, 3),
            Reward("-20% w e-sklepie kibica", "Kod rabatowy na koszulki, szaliki i gadżety.", "🛍️", RewardCategory.Couch, 800, null),
            Reward("Pakiet 10 GB", "Dodatkowy internet na oglądanie skrótów meczów.", "📶", RewardCategory.Couch, 1500, "Orange"),
            Reward("-25 zł na jedzenie z dostawą", "Na kolejny mecz oglądany ze znajomymi.", "🍕", RewardCategory.Couch, 1000, null),
            Reward("Koszulka z autografem", "Wylosowana koszulka meczowa z podpisami kadry.", "👕", RewardCategory.Couch, 10000, null, 5));
        await db.SaveChangesAsync();
    }

    private static Reward Reward(string name, string description, string emoji, RewardCategory category, int cost,
        string? sponsor, int? stock = null) => new()
    {
        Name = name, Description = description, Emoji = emoji, Category = category, Cost = cost, Sponsor = sponsor, Stock = stock
    };

    private static Team Team(string name, string shortName, string color,
        params (string Name, int Number, string Position, string Club, int BirthYear)[] players)
    {
        var team = new Team { Name = name, ShortName = shortName, Color = color };
        team.Players.AddRange(players.Select(p => new Player
        {
            Name = p.Name, Number = p.Number, Position = p.Position, Club = p.Club, BirthYear = p.BirthYear, Team = team
        }));
        return team;
    }

    private static Match Match(Team home, Team away, DateTime kickoff, string competition, string stadium, double lat, double lng) => new()
    {
        HomeTeam = home,
        AwayTeam = away,
        KickoffAt = kickoff,
        Competition = competition,
        StadiumName = stadium,
        StadiumLat = lat,
        StadiumLng = lng,
        StadiumCode = "STAD-" + Convert.ToHexString(Guid.NewGuid().ToByteArray()[..3]),
        TvSecret = Convert.ToHexString(Guid.NewGuid().ToByteArray())
    };

    private static void Goal(Match match, Team team, Player scorer, int minute)
    {
        match.Goals.Add(new MatchGoal { Team = team, Player = scorer, Minute = minute });
        if (team == match.HomeTeam) match.HomeScore++; else match.AwayScore++;
    }
}
