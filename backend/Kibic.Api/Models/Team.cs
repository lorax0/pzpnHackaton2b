namespace Kibic.Api.Models;

public class Team
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public required string ShortName { get; set; }
    /// <summary>Kolor w formacie #RRGGBB.</summary>
    public required string Color { get; set; }

    public List<Player> Players { get; set; } = [];
}
