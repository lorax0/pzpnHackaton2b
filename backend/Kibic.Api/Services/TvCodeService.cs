using System.Security.Cryptography;
using System.Text;

namespace Kibic.Api.Services;

public interface ITvCodeService
{
    (string Code, DateTime ValidUntil) Current(string secret);
    bool Validate(string secret, string code);
    int PeriodSeconds { get; }
}

/// <summary>
/// Rotujące kody do check-inu przed TV (wyświetlane w transmisji). Kod zmienia się co 90 s,
/// akceptujemy bieżący i poprzedni, więc zdjęcie kodu wrzucone do sieci szybko traci ważność.
/// </summary>
public class TvCodeService(TimeProvider clock) : ITvCodeService
{
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    public int PeriodSeconds => 90;

    public (string Code, DateTime ValidUntil) Current(string secret)
    {
        var window = Window();
        return (Generate(secret, window), DateTimeOffset.FromUnixTimeSeconds((window + 1) * PeriodSeconds).UtcDateTime);
    }

    public bool Validate(string secret, string code)
    {
        var normalized = code.Trim().ToUpperInvariant();
        var window = Window();
        return normalized == Generate(secret, window) || normalized == Generate(secret, window - 1);
    }

    private long Window() => clock.GetUtcNow().ToUnixTimeSeconds() / PeriodSeconds;

    private static string Generate(string secret, long window)
    {
        var hash = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), BitConverter.GetBytes(window));
        var sb = new StringBuilder(6);
        for (var i = 0; i < 6; i++) sb.Append(Alphabet[hash[i] % Alphabet.Length]);
        return sb.ToString();
    }
}
