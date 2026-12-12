using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Kibic.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class PenaltyDuels : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "PenaltyDuels",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    PlayerAId = table.Column<Guid>(type: "uuid", nullable: false),
                    PlayerBId = table.Column<Guid>(type: "uuid", nullable: true),
                    IsBot = table.Column<bool>(type: "boolean", nullable: false),
                    CurrentRound = table.Column<int>(type: "integer", nullable: false),
                    RoundDeadline = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ScoreA = table.Column<int>(type: "integer", nullable: false),
                    ScoreB = table.Column<int>(type: "integer", nullable: false),
                    WinnerId = table.Column<Guid>(type: "uuid", nullable: true),
                    PointsA = table.Column<int>(type: "integer", nullable: false),
                    PointsB = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    StartedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    FinishedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PenaltyDuels", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PenaltyDuels_Users_PlayerAId",
                        column: x => x.PlayerAId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_PenaltyDuels_Users_PlayerBId",
                        column: x => x.PlayerBId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "PenaltyDuelRounds",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    DuelId = table.Column<int>(type: "integer", nullable: false),
                    Number = table.Column<int>(type: "integer", nullable: false),
                    AShot = table.Column<int>(type: "integer", nullable: true),
                    ADive = table.Column<int>(type: "integer", nullable: true),
                    BShot = table.Column<int>(type: "integer", nullable: true),
                    BDive = table.Column<int>(type: "integer", nullable: true),
                    AScored = table.Column<bool>(type: "boolean", nullable: true),
                    BScored = table.Column<bool>(type: "boolean", nullable: true),
                    ResolvedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PenaltyDuelRounds", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PenaltyDuelRounds_PenaltyDuels_DuelId",
                        column: x => x.DuelId,
                        principalTable: "PenaltyDuels",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_PenaltyDuelRounds_DuelId_Number",
                table: "PenaltyDuelRounds",
                columns: new[] { "DuelId", "Number" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PenaltyDuels_PlayerAId",
                table: "PenaltyDuels",
                column: "PlayerAId");

            migrationBuilder.CreateIndex(
                name: "IX_PenaltyDuels_PlayerBId",
                table: "PenaltyDuels",
                column: "PlayerBId");

            migrationBuilder.CreateIndex(
                name: "IX_PenaltyDuels_Status",
                table: "PenaltyDuels",
                column: "Status");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "PenaltyDuelRounds");

            migrationBuilder.DropTable(
                name: "PenaltyDuels");
        }
    }
}
