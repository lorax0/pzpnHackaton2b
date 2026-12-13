using Kibic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kibic.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<AppUser> Users => Set<AppUser>();
    public DbSet<League> Leagues => Set<League>();
    public DbSet<HeadballMatch> HeadballMatches => Set<HeadballMatch>();
    public DbSet<StandArenaMatch> StandArenaMatches => Set<StandArenaMatch>();
    public DbSet<QuizDuel> QuizDuels => Set<QuizDuel>();
    public DbSet<FanPoll> FanPolls => Set<FanPoll>();
    public DbSet<WatchRoom> WatchRooms => Set<WatchRoom>();
    public DbSet<MatchPrize> MatchPrizes => Set<MatchPrize>();
    public DbSet<Branding> Brandings => Set<Branding>();
    public DbSet<WatchRoomMember> WatchRoomMembers => Set<WatchRoomMember>();
    public DbSet<WatchRoomMessage> WatchRoomMessages => Set<WatchRoomMessage>();
    public DbSet<FanPollVote> FanPollVotes => Set<FanPollVote>();
    public DbSet<QuizDuelRound> QuizDuelRounds => Set<QuizDuelRound>();
    public DbSet<FaceClip> FaceClips => Set<FaceClip>();
    public DbSet<SpecialQuestion> SpecialQuestions => Set<SpecialQuestion>();
    public DbSet<SpecialAnswer> SpecialAnswers => Set<SpecialAnswer>();
    public DbSet<LeagueMember> LeagueMembers => Set<LeagueMember>();
    public DbSet<Team> Teams => Set<Team>();
    public DbSet<Player> Players => Set<Player>();
    public DbSet<Match> Matches => Set<Match>();
    public DbSet<MatchGoal> MatchGoals => Set<MatchGoal>();
    public DbSet<MatchCard> MatchCards => Set<MatchCard>();
    public DbSet<Prediction> Predictions => Set<Prediction>();
    public DbSet<FlashPrediction> FlashPredictions => Set<FlashPrediction>();
    public DbSet<PointTransaction> PointTransactions => Set<PointTransaction>();
    public DbSet<QuizAttempt> QuizAttempts => Set<QuizAttempt>();
    public DbSet<PenaltyShootout> PenaltyShootouts => Set<PenaltyShootout>();
    public DbSet<PenaltyDuel> PenaltyDuels => Set<PenaltyDuel>();
    public DbSet<PenaltyDuelRound> PenaltyDuelRounds => Set<PenaltyDuelRound>();
    public DbSet<Reward> Rewards => Set<Reward>();
    public DbSet<Avatar> Avatars => Set<Avatar>();
    public DbSet<StandSession> StandSessions => Set<StandSession>();
    public DbSet<RewardRedemption> RewardRedemptions => Set<RewardRedemption>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<StandArenaMatch>(e =>
        {
            e.Property(m => m.Code).HasMaxLength(6);
            e.Property(m => m.StandName).HasMaxLength(60);
            e.Property(m => m.NextCode).HasMaxLength(6);
            e.HasIndex(m => m.Code).IsUnique();
            e.HasIndex(m => new { m.Player1Id, m.Date });
            e.HasIndex(m => new { m.Player2Id, m.Date });
            e.HasOne(m => m.Player1).WithMany().HasForeignKey(m => m.Player1Id).OnDelete(DeleteBehavior.SetNull);
            e.HasOne(m => m.Player2).WithMany().HasForeignKey(m => m.Player2Id).OnDelete(DeleteBehavior.SetNull);
        });
        b.Entity<HeadballMatch>(e =>
        {
            e.Property(m => m.Difficulty).HasConversion<string>().HasMaxLength(8);
            e.HasIndex(m => new { m.UserId, m.Date });
        });
        b.Entity<FaceClip>(e =>
        {
            e.Property(c => c.Title).HasMaxLength(60);
            e.Property(c => c.ObjectKey).HasMaxLength(128);
            e.Property(c => c.ContentType).HasMaxLength(32);
            e.Property(c => c.Kind).HasConversion<string>().HasMaxLength(16);
            e.Property(c => c.KeyframesJson).HasColumnType("jsonb");
        });
        b.Entity<SpecialQuestion>(e =>
        {
            e.Property(q => q.Text).HasMaxLength(140);
            e.Property(q => q.Sponsor).HasMaxLength(40);
            e.Property(q => q.Audience).HasConversion<string>().HasMaxLength(16);
            e.HasIndex(q => q.MatchId);
            e.HasOne(q => q.Match).WithMany().HasForeignKey(q => q.MatchId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<SpecialAnswer>(e =>
        {
            // Jedna odpowiedź na kartę — unikalny indeks chroni przed podwójnym kliknięciem.
            e.HasIndex(a => new { a.QuestionId, a.MatchCardId }).IsUnique();
            e.HasOne(a => a.Question).WithMany(q => q.Answers).HasForeignKey(a => a.QuestionId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(a => a.MatchCard).WithMany().HasForeignKey(a => a.MatchCardId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<League>(e =>
        {
            e.Property(l => l.Name).HasMaxLength(40);
            e.Property(l => l.InviteCode).HasMaxLength(6);
            e.HasIndex(l => l.InviteCode).IsUnique();
            e.HasOne(l => l.Owner).WithMany().HasForeignKey(l => l.OwnerId).OnDelete(DeleteBehavior.Restrict);
        });
        b.Entity<LeagueMember>(e =>
        {
            e.HasKey(m => new { m.LeagueId, m.UserId });
            e.HasIndex(m => m.UserId);
            e.HasOne(m => m.League).WithMany(l => l.Members).HasForeignKey(m => m.LeagueId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(m => m.User).WithMany().HasForeignKey(m => m.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<AppUser>(e =>
        {
            e.Property(u => u.Nick).HasMaxLength(32);
            e.HasIndex(u => u.Nick).IsUnique();
            e.Property(u => u.City).HasMaxLength(64);
            e.Property(u => u.PhotoKey).HasMaxLength(128);
        });

        b.Entity<Team>(e =>
        {
            e.Property(t => t.Name).HasMaxLength(64);
            e.Property(t => t.ShortName).HasMaxLength(8);
            e.Property(t => t.Color).HasMaxLength(7);
        });

        b.Entity<Player>(e =>
        {
            e.Property(p => p.Name).HasMaxLength(64);
            e.Property(p => p.Position).HasMaxLength(2);
            e.Property(p => p.Club).HasMaxLength(64);
        });

        b.Entity<Match>(e =>
        {
            e.HasOne(m => m.HomeTeam).WithMany().HasForeignKey(m => m.HomeTeamId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(m => m.AwayTeam).WithMany().HasForeignKey(m => m.AwayTeamId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(m => m.MvpPlayer).WithMany().HasForeignKey(m => m.MvpPlayerId).OnDelete(DeleteBehavior.SetNull);
            e.Property(m => m.Status).HasConversion<string>().HasMaxLength(16);
            e.Property(m => m.Competition).HasMaxLength(64);
            e.Property(m => m.StadiumName).HasMaxLength(64);
            e.Property(m => m.StadiumCode).HasMaxLength(16);
            e.Property(m => m.TvSecret).HasMaxLength(64);
        });

        b.Entity<MatchGoal>(e =>
        {
            e.HasOne(g => g.Player).WithMany().HasForeignKey(g => g.PlayerId).OnDelete(DeleteBehavior.SetNull);
            e.HasOne(g => g.Team).WithMany().HasForeignKey(g => g.TeamId).OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<MatchCard>(e =>
        {
            e.HasIndex(c => new { c.UserId, c.MatchId }).IsUnique();
            e.Property(c => c.Mode).HasConversion<string>().HasMaxLength(16);
            e.Property(c => c.Sector).HasMaxLength(16);
        });

        b.Entity<Prediction>(e =>
        {
            e.HasIndex(p => new { p.MatchCardId, p.Type }).IsUnique();
            e.Property(p => p.Type).HasConversion<string>().HasMaxLength(16);
            e.Property(p => p.Outcome).HasConversion<string>().HasMaxLength(8);
            e.HasOne(p => p.Player).WithMany().HasForeignKey(p => p.PlayerId).OnDelete(DeleteBehavior.SetNull);
        });

        b.Entity<QuizAttempt>(e =>
        {
            e.HasIndex(q => new { q.UserId, q.Date }).IsUnique();
            e.HasOne(q => q.Player).WithMany().HasForeignKey(q => q.PlayerId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<PenaltyShootout>(e => e.HasIndex(p => new { p.UserId, p.Date }));

        b.Entity<Reward>(e =>
        {
            e.Property(r => r.Name).HasMaxLength(64);
            e.Property(r => r.Description).HasMaxLength(256);
            e.Property(r => r.Emoji).HasMaxLength(8);
            e.Property(r => r.Sponsor).HasMaxLength(64);
            e.Property(r => r.Category).HasConversion<string>().HasMaxLength(16);
        });

        b.Entity<RewardRedemption>(e =>
        {
            e.Property(r => r.Code).HasMaxLength(16);
            e.HasIndex(r => r.Code).IsUnique();
            e.HasIndex(r => r.UserId);
        });

        b.Entity<Avatar>(e =>
        {
            e.HasKey(a => a.UserId);
            e.HasOne(a => a.User).WithOne().HasForeignKey<Avatar>(a => a.UserId);
            e.Property(a => a.StandName).HasMaxLength(64);
            e.Property(a => a.Build).HasMaxLength(16);
            e.Property(a => a.SkinTone).HasMaxLength(7);
            e.Property(a => a.HairColor).HasMaxLength(7);
            e.Property(a => a.JerseyName).HasMaxLength(12);
        });

        b.Entity<StandSession>(e =>
        {
            e.Property(s => s.Code).HasMaxLength(8);
            e.HasIndex(s => s.Code).IsUnique();
            e.Property(s => s.StandName).HasMaxLength(64);
        });

        b.Entity<PenaltyDuel>(e =>
        {
            e.Property(d => d.Status).HasConversion<string>().HasMaxLength(16);
            e.HasOne(d => d.PlayerA).WithMany().HasForeignKey(d => d.PlayerAId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(d => d.PlayerB).WithMany().HasForeignKey(d => d.PlayerBId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(d => d.Status);
            e.HasMany(d => d.Rounds).WithOne().HasForeignKey(r => r.DuelId);
        });

        b.Entity<Branding>(e =>
        {
            e.Property(x => x.Id).ValueGeneratedNever();
            e.Property(x => x.AppName).HasMaxLength(30);
            e.Property(x => x.LogoEmoji).HasMaxLength(16);
            e.Property(x => x.PrimaryColor).HasMaxLength(7);
            e.Property(x => x.AccentColor).HasMaxLength(7);
            e.Property(x => x.Hashtag).HasMaxLength(25);
            e.Property(x => x.Sponsor).HasMaxLength(40);
        });
        b.Entity<MatchPrize>(e =>
        {
            e.Property(p => p.Mode).HasConversion<string>().HasMaxLength(16);
            e.Property(p => p.Title).HasMaxLength(80);
            e.Property(p => p.Code).HasMaxLength(16);
            e.HasIndex(p => new { p.MatchId, p.Mode, p.Rank }).IsUnique();
            e.HasIndex(p => p.UserId);
            e.HasOne(p => p.Match).WithMany().HasForeignKey(p => p.MatchId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(p => p.User).WithMany().HasForeignKey(p => p.UserId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<WatchRoom>(e =>
        {
            e.Property(r => r.Name).HasMaxLength(40);
            e.Property(r => r.Code).HasMaxLength(8);
            e.HasIndex(r => r.Code).IsUnique();
            e.HasOne(r => r.Match).WithMany().HasForeignKey(r => r.MatchId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<WatchRoomMember>(e =>
        {
            e.HasKey(m => new { m.RoomId, m.UserId });
            e.HasOne(m => m.Room).WithMany(r => r.Members).HasForeignKey(m => m.RoomId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(m => m.User).WithMany().HasForeignKey(m => m.UserId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<WatchRoomMessage>(e =>
        {
            e.Property(m => m.Text).HasMaxLength(200);
            e.HasIndex(m => new { m.RoomId, m.Id });
            e.HasOne<WatchRoom>().WithMany().HasForeignKey(m => m.RoomId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(m => m.User).WithMany().HasForeignKey(m => m.UserId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<FanPoll>(e =>
        {
            e.Property(p => p.Kind).HasConversion<string>().HasMaxLength(16);
            e.Property(p => p.Question).HasMaxLength(140);
            e.HasMany(p => p.Votes).WithOne().HasForeignKey(v => v.PollId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<FanPollVote>(e =>
        {
            e.HasIndex(v => new { v.PollId, v.UserId }).IsUnique();
            e.HasOne<AppUser>().WithMany().HasForeignKey(v => v.UserId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<QuizDuel>(e =>
        {
            e.Property(d => d.Status).HasConversion<string>().HasMaxLength(16);
            e.HasOne(d => d.PlayerA).WithMany().HasForeignKey(d => d.PlayerAId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(d => d.PlayerB).WithMany().HasForeignKey(d => d.PlayerBId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(d => d.Status);
            e.HasMany(d => d.Rounds).WithOne().HasForeignKey(r => r.DuelId);
        });
        b.Entity<QuizDuelRound>(e => e.HasIndex(r => new { r.DuelId, r.Number }).IsUnique());

        b.Entity<PenaltyDuelRound>(e => e.HasIndex(r => new { r.DuelId, r.Number }).IsUnique());

        b.Entity<PointTransaction>(e =>
        {
            e.Property(t => t.Reason).HasMaxLength(128);
            e.HasIndex(t => t.UserId);
        });
    }
}
