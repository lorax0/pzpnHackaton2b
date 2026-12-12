using System.Net;
using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using Kibic.Api.Infrastructure;
using Microsoft.Extensions.Options;

namespace Kibic.Api.Services;

public record StoredObject(Stream Content, string ContentType, string? ETag, long Length);

public record ObjectInfo(string ContentType, string? ETag, long Length);

public interface IObjectStorage
{
    Task PutAsync(string key, byte[] content, string contentType, CancellationToken ct);
    Task<StoredObject?> GetAsync(string key, CancellationToken ct);
    /// <summary>Fragment obiektu [from, to] (włącznie) — do odtwarzania wideo z przewijaniem.</summary>
    Task<StoredObject?> GetRangeAsync(string key, long from, long to, CancellationToken ct);
    Task<ObjectInfo?> HeadAsync(string key, CancellationToken ct);
    Task PutStreamAsync(string key, Stream content, string contentType, CancellationToken ct);
    Task DeleteAsync(string key, CancellationToken ct);
}

/// <summary>Klient S3 — działa z SeaweedFS, MinIO, RustFS, Garage i AWS.</summary>
public sealed class S3ObjectStorage : IObjectStorage, IDisposable
{
    private readonly AmazonS3Client _s3;
    private readonly string _bucket;
    private readonly ILogger<S3ObjectStorage> _log;
    private volatile bool _bucketReady;

    public S3ObjectStorage(IOptions<StorageOptions> options, ILogger<S3ObjectStorage> log)
    {
        var o = options.Value;
        _bucket = o.Bucket;
        _log = log;
        _s3 = new AmazonS3Client(new BasicAWSCredentials(o.AccessKey, o.SecretKey), new AmazonS3Config
        {
            ServiceURL = o.ServiceUrl,
            ForcePathStyle = true,
            AuthenticationRegion = "us-east-1",
            // Nowe SDK domyślnie wysyła sumy CRC w trailerach — nie każdy serwer zgodny z S3 to obsługuje.
            RequestChecksumCalculation = RequestChecksumCalculation.WHEN_REQUIRED,
            ResponseChecksumValidation = ResponseChecksumValidation.WHEN_REQUIRED
        });
    }

    public async Task PutAsync(string key, byte[] content, string contentType, CancellationToken ct)
    {
        await EnsureBucketAsync(ct);
        using var stream = new MemoryStream(content);
        await _s3.PutObjectAsync(new PutObjectRequest
        {
            BucketName = _bucket,
            Key = key,
            InputStream = stream,
            ContentType = contentType,
            UseChunkEncoding = false
        }, ct);
    }

    public async Task<StoredObject?> GetAsync(string key, CancellationToken ct)
    {
        try
        {
            var res = await _s3.GetObjectAsync(_bucket, key, ct);
            return new StoredObject(res.ResponseStream, res.Headers.ContentType ?? "application/octet-stream", res.ETag, res.ContentLength);
        }
        catch (AmazonS3Exception e) when (e.StatusCode == HttpStatusCode.NotFound)
        {
            return null;
        }
    }

    public async Task<StoredObject?> GetRangeAsync(string key, long from, long to, CancellationToken ct)
    {
        try
        {
            var res = await _s3.GetObjectAsync(new GetObjectRequest { BucketName = _bucket, Key = key, ByteRange = new ByteRange(from, to) }, ct);
            return new StoredObject(res.ResponseStream, res.Headers.ContentType ?? "application/octet-stream", res.ETag, res.ContentLength);
        }
        catch (AmazonS3Exception e) when (e.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.RequestedRangeNotSatisfiable)
        {
            return null;
        }
    }

    public async Task<ObjectInfo?> HeadAsync(string key, CancellationToken ct)
    {
        try
        {
            var res = await _s3.GetObjectMetadataAsync(_bucket, key, ct);
            return new ObjectInfo(res.Headers.ContentType ?? "application/octet-stream", res.ETag, res.ContentLength);
        }
        catch (AmazonS3Exception e) when (e.StatusCode == HttpStatusCode.NotFound)
        {
            return null;
        }
    }

    public async Task PutStreamAsync(string key, Stream content, string contentType, CancellationToken ct)
    {
        await EnsureBucketAsync(ct);
        await _s3.PutObjectAsync(new PutObjectRequest
        {
            BucketName = _bucket,
            Key = key,
            InputStream = content,
            ContentType = contentType,
            UseChunkEncoding = false,
            AutoCloseStream = false
        }, ct);
    }

    public async Task DeleteAsync(string key, CancellationToken ct)
    {
        try
        {
            await _s3.DeleteObjectAsync(_bucket, key, ct);
        }
        catch (AmazonS3Exception e)
        {
            // Sprzątanie starego pliku nie może wywrócić zapisu nowego.
            _log.LogWarning(e, "Nie udało się usunąć {Key}", key);
        }
    }

    private async Task EnsureBucketAsync(CancellationToken ct)
    {
        if (_bucketReady) return;
        try
        {
            await _s3.PutBucketAsync(new PutBucketRequest { BucketName = _bucket }, ct);
        }
        catch (AmazonS3Exception e) when (e.ErrorCode is "BucketAlreadyOwnedByYou" or "BucketAlreadyExists")
        {
        }
        _bucketReady = true;
    }

    public void Dispose() => _s3.Dispose();
}
