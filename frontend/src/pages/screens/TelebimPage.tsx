import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { matchesApi, pollsApi, prizesApi } from '../../api/endpoints'
import type { Goal, Leaderboard, MatchDetails } from '../../api/types'
import { AvatarFigure } from '../../components/AvatarFigure'
import { PixelFace } from '../../components/PixelFace'
import { QuestionBanner } from '../../components/QuestionBanner'
import { Scoreboard } from '../../components/Scoreboard'
import { useBranding } from '../../hooks/useBranding'
import { usePolling } from '../../hooks/usePolling'

/** Widok na telebim stadionowy: wynik + TOP 10 Ligi Stadionowej meczu. */
export function TelebimPage() {
  const id = Number(useParams().id)
  const { branding } = useBranding()
  const { data: match } = usePolling(() => matchesApi.get(id), 5000, [id])
  const { data: board } = usePolling(() => matchesApi.leaderboard(id, 'Stadium', 10), 5000, [id])
  const celebration = useGoalCelebration(match)
  const { data: song } = usePolling(pollsApi.goalSong, 30000)
  const { data: prizes } = usePolling(() => prizesApi.match(id), 15000, [id])
  const prizeOf = (userId: string) => prizes?.find((p) => p.mode === 'Stadium' && p.userId === userId)

  if (!match) return null
  return (
    <div className="screen telebim">
      {celebration && <GoalCelebration goal={celebration} match={match} board={board} song={song?.title} />}
      <Scoreboard match={match} big />
      <QuestionBanner matchId={id} audience="stadium" />
      <h1>🏆 TOP 10 kibiców na trybunach</h1>
      {board && board.entries.some((e) => e.avatar || e.photoUrl) && (
        <div className="podium">
          {[1, 0, 2].map((i) => board.entries[i]).filter(Boolean).map((e) => (
            <div key={e.userId} className={`podium-place p${e.rank}`}>
              {e.avatar ? (
                <AvatarFigure avatar={e.avatar} photoUrl={e.photoUrl} size={e.rank === 1 ? 150 : 115} celebrate />
              ) : e.photoUrl ? (
                <PixelFace url={e.photoUrl} nick={e.nick} size={e.rank === 1 ? 120 : 90} />
              ) : (
                <div className="podium-empty">🙋</div>
              )}
              <strong>{e.nick}</strong>
              <div className="podium-step">{e.rank}</div>
            </div>
          ))}
        </div>
      )}
      <ol className="telebim-board">
        {board?.entries.map((e) => (
          <li key={e.userId} className={`r${e.rank}`}>
            <span className="rank">{e.rank}</span>
            <span className="nick"><PixelFace url={e.photoUrl} nick={e.nick} size={40} /> {e.nick}{prizeOf(e.userId) && <span className="prize">{prizeOf(e.userId)!.emoji}</span>}</span>
            <span className="pts">{e.points}</span>
          </li>
        ))}
        {board && board.entries.length === 0 && <li className="empty">Zamelduj się w aplikacji i typuj — Twoje imię może być tutaj!</li>}
      </ol>
      <footer>{branding.appName} · punkty x1.5 na stadionie{branding.sponsor ? ` · partner: ${branding.sponsor}` : ''}</footer>
    </div>
  )
}

const CELEBRATION_MS = 12000

/** Nowy gol (nie ten widoczny przy pierwszym załadowaniu) → nakładka na ~12 s. */
function useGoalCelebration(match: MatchDetails | null | undefined) {
  const seenIds = useRef<Set<number> | null>(null)
  const [goal, setGoal] = useState<Goal | null>(null)

  useEffect(() => {
    if (!match) return
    const ids = new Set(match.goals.map((g) => g.id))
    const previous = seenIds.current
    seenIds.current = ids
    if (!previous) return
    const fresh = match.goals.filter((g) => !previous.has(g.id)).sort((a, b) => b.id - a.id)[0]
    if (fresh) setGoal(fresh)
  }, [match])

  useEffect(() => {
    if (!goal) return
    const t = setTimeout(() => setGoal(null), CELEBRATION_MS)
    return () => clearTimeout(t)
  }, [goal])

  return goal
}

function GoalCelebration({ goal, match, board, song }: { goal: Goal; match: MatchDetails; board: Leaderboard | null | undefined; song?: string }) {
  const team = goal.teamId === match.home.id ? match.home : match.away
  const fans = (board?.entries ?? []).slice(0, 5)

  return (
    <div className="goal-celebration" style={{ ['--team' as string]: team.color }}>
      <div className="confetti" aria-hidden>
        {Array.from({ length: 60 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 12) * 0.25}s`, animationDuration: `${2.6 + (i % 5) * 0.4}s` }} />
        ))}
      </div>
      <div className="goal-banner">
        <h1>GOOOL!</h1>
        <p>
          {team.name} · {goal.playerName ?? 'gol'} {goal.minute}'{goal.ownGoal ? ' (sam.)' : ''}
        </p>
        <div className="goal-score">
          {match.home.shortName} {match.homeScore} : {match.awayScore} {match.away.shortName}
        </div>
        {song && <div className="goal-song">🎵 {song} <span>· wybór kibiców</span></div>}
      </div>
      {fans.length > 0 && (
        <>
          <h2 className="celebrants-title">🙌 Cieszynka liderów trybun</h2>
          <div className="celebrants">
            {fans.map((e, i) => (
              <div key={e.userId} className="celebrant" style={{ animationDelay: `${0.8 + i * 0.15}s` }}>
                <div className="jump" style={{ animationDelay: `${i * 0.12}s` }}>
                  {e.avatar ? (
                    <AvatarFigure avatar={e.avatar} photoUrl={e.photoUrl} size={i === 0 ? 170 : 130} celebrate />
                  ) : (
                    <PixelFace url={e.photoUrl} nick={e.nick} size={i === 0 ? 130 : 100} />
                  )}
                </div>
                <strong>{e.rank}. {e.nick}</strong>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
