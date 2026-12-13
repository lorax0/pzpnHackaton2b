using System.Text.Json.Serialization;
using Kibic.Api.Data;
using Kibic.Api.Infrastructure;
using Kibic.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Extensions;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration config)
    {
        services.AddDbContext<AppDbContext>(o =>
            o.UseNpgsql(config.GetConnectionString("Default")));

        services.AddSingleton(TimeProvider.System);
        services.Configure<StorageOptions>(config.GetSection(StorageOptions.Section));
        services.AddSingleton<IObjectStorage, S3ObjectStorage>();
        services.AddProblemDetails();
        services.AddExceptionHandler<AppExceptionHandler>();
        services.ConfigureHttpJsonOptions(o =>
            o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

        return services;
    }

    public static IServiceCollection AddAppServices(this IServiceCollection services)
    {
        services.AddSingleton<ITvCodeService, TvCodeService>();
        services.AddScoped<IUserService, UserService>();
        services.AddScoped<IPointsService, PointsService>();
        services.AddScoped<IMatchService, MatchService>();
        services.AddScoped<IMatchCardService, MatchCardService>();
        services.AddScoped<IAdminMatchService, AdminMatchService>();
        services.AddScoped<ISettlementService, SettlementService>();
        services.AddScoped<ILeaderboardService, LeaderboardService>();
        services.AddScoped<IProfileService, ProfileService>();
        services.AddScoped<IQuizService, QuizService>();
        services.AddScoped<IPenaltyService, PenaltyService>();
        services.AddScoped<IDuelService, DuelService>();
        services.AddScoped<IRewardService, RewardService>();
        services.AddScoped<IAvatarService, AvatarService>();
        services.AddScoped<IPhotoService, PhotoService>();
        services.AddScoped<IFanClipService, FanClipService>();
        services.AddScoped<ILeagueService, LeagueService>();
        services.AddScoped<ISpecialQuestionService, SpecialQuestionService>();
        services.AddScoped<IFaceClipService, FaceClipService>();
        services.AddScoped<IHeadballService, HeadballService>();
        services.AddScoped<IStandArenaService, StandArenaService>();
        services.AddScoped<IQuizDuelService, QuizDuelService>();
        services.AddScoped<IPollService, PollService>();
        services.AddScoped<IWatchRoomService, WatchRoomService>();
        services.AddScoped<IBrandingService, BrandingService>();
        services.AddScoped<IDemoService, DemoService>();

        return services;
    }
}
