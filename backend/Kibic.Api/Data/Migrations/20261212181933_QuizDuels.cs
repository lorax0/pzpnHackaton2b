using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Kibic.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class QuizDuels : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "QuizDuels",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    PlayerAId = table.Column<Guid>(type: "uuid", nullable: false),
                    PlayerBId = table.Column<Guid>(type: "uuid", nullable: true),
                    IsBot = table.Column<bool>(type: "boolean", nullable: false),
                    CurrentRound = table.Column<int>(type: "integer", nullable: false),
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
                    table.PrimaryKey("PK_QuizDuels", x => x.Id);
                    table.ForeignKey(
                        name: "FK_QuizDuels_Users_PlayerAId",
                        column: x => x.PlayerAId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_QuizDuels_Users_PlayerBId",
                        column: x => x.PlayerBId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "QuizDuelRounds",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    DuelId = table.Column<int>(type: "integer", nullable: false),
                    Number = table.Column<int>(type: "integer", nullable: false),
                    QuestionIndex = table.Column<int>(type: "integer", nullable: false),
                    Order = table.Column<List<int>>(type: "integer[]", nullable: false),
                    OpenAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ResolvedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    AChoice = table.Column<int>(type: "integer", nullable: true),
                    AAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    BChoice = table.Column<int>(type: "integer", nullable: true),
                    BAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    APoints = table.Column<int>(type: "integer", nullable: false),
                    BPoints = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_QuizDuelRounds", x => x.Id);
                    table.ForeignKey(
                        name: "FK_QuizDuelRounds_QuizDuels_DuelId",
                        column: x => x.DuelId,
                        principalTable: "QuizDuels",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_QuizDuelRounds_DuelId_Number",
                table: "QuizDuelRounds",
                columns: new[] { "DuelId", "Number" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_QuizDuels_PlayerAId",
                table: "QuizDuels",
                column: "PlayerAId");

            migrationBuilder.CreateIndex(
                name: "IX_QuizDuels_PlayerBId",
                table: "QuizDuels",
                column: "PlayerBId");

            migrationBuilder.CreateIndex(
                name: "IX_QuizDuels_Status",
                table: "QuizDuels",
                column: "Status");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "QuizDuelRounds");

            migrationBuilder.DropTable(
                name: "QuizDuels");
        }
    }
}
