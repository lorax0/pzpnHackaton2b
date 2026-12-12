namespace Kibic.Api.Models;

public class Player
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public int Number { get; set; }
    /// <summary>BR / OB / PO / NA</summary>
    public required string Position { get; set; }
    public required string Club { get; set; }
    public int BirthYear { get; set; }

    public int TeamId { get; set; }
    public Team Team { get; set; } = null!;
}
