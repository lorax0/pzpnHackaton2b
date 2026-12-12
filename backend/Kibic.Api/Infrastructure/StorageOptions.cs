namespace Kibic.Api.Infrastructure;

/// <summary>Magazyn obiektów zgodny z S3 (SeaweedFS lokalnie; w chmurze dowolne S3).</summary>
public class StorageOptions
{
    public const string Section = "Storage";

    public string ServiceUrl { get; set; } = "http://127.0.0.1:8333";
    public string AccessKey { get; set; } = "";
    public string SecretKey { get; set; } = "";
    public string Bucket { get; set; } = "kibic-avatars";
}
