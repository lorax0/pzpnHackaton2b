namespace Kibic.Api.Models;

/// <summary>Seria 5 rzutów karnych na bramkarza sterowanego przez serwer.</summary>
public class PenaltyShootout
{
    public int Id { get; set; }
    public Guid UserId { get; set; }
    public AppUser User { get; set; } = null!;

    public DateOnly Date { get; set; }
    /// <summary>Strefy strzałów kibica (0–4).</summary>
    public List<int> ShotZones { get; set; } = [];
    /// <summary>Strefy, w które rzucił się bramkarz (0–4).</summary>
    public List<int> KeeperZones { get; set; } = [];

    public int Goals { get; set; }
    public int Points { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? FinishedAt { get; set; }
}
