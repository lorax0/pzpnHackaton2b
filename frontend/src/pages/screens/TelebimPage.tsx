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
import { cn } from '../../lib/cn'
import { Music } from 'lucide-react'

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
    <div className="min-h-dvh bg-[#05070b] bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--red)_22%,transparent),transparent_60%)] px-4 py-8 text-[#f1f3f7] md:px-12">
      {celebration && <GoalCelebration goal={celebration} match={match} board={board} song={song?.title} />}
      <Scoreboard match={match} big screen />
      <QuestionBanner matchId={id} audience="stadium" />
      <h1 className="text-center text-[2.2rem] font-extrabold tracking-wider text-white uppercase">TOP 10 kibiców na trybunach</h1>
      {board && board.entries.some((e) => e.avatar || e.photoUrl) && (
        <div className="mx-auto mb-6 flex items-end justify-center gap-8">
          {[1, 0, 2].map((i) => board.entries[i]).filter(Boolean).map((e) => (
            <div key={e.userId} className="podium-place flex flex-col items-center gap-1.5 text-[1.3rem]">
              {e.avatar ? (
                <AvatarFigure avatar={e.avatar} photoUrl={e.photoUrl} size={e.rank === 1 ? 150 : 115} celebrate />
              ) : e.photoUrl ? (
                <PixelFace url={e.photoUrl} nick={e.nick} size={e.rank === 1 ? 120 : 90} className="rounded-xl border-4 border-white" />
              ) : (
                <div className="grid size-24 place-items-center rounded-xl border-2 border-dashed border-white/25" />
              )}
              <strong>{e.nick}</strong>
              <div className={cn('grid w-[120px] place-items-center rounded-t-lg text-[2rem] font-black text-black', e.rank === 1 ? 'h-20 bg-gradient-to-b from-[#f5c542] to-[#b8922a]' : e.rank === 2 ? 'h-14 bg-gradient-to-b from-[#e6ebf2] to-[#9aa3b5]' : 'h-10 bg-gradient-to-b from-[#d08a4b] to-[#8a5a2b]')}>{e.rank}</div>
            </div>
          ))}
        </div>
      )}
      <ol className="mx-auto grid max-w-[900px] gap-x-6 gap-y-2.5 md:grid-flow-col md:grid-cols-2 md:grid-rows-5">
        {board?.entries.map((e) => (
          <li key={e.userId} className={cn('grid grid-cols-[60px_1fr_auto] items-center rounded-xl bg-white/5 px-4 py-2.5 text-[1.8rem]', e.rank === 1 && 'bg-gradient-to-r from-[color-mix(in_srgb,var(--gold)_33%,transparent)] to-white/5')}>
            <span className={cn('text-center font-bold', ['text-accent', 'text-[#e6ebf2]', 'text-[#d08a4b]'][e.rank - 1] ?? 'text-[#cfd6e0]')}>{e.rank}</span>
            <span className="flex min-w-0 items-center gap-2.5 font-semibold"><PixelFace url={e.photoUrl} nick={e.nick} size={40} className="rounded-lg" /> <span className="truncate">{e.nick}</span>{prizeOf(e.userId) && <span className="text-[0.9em]">{prizeOf(e.userId)!.emoji}</span>}</span>
            <span className="font-bold tabular-nums">{e.points}</span>
          </li>
        ))}
        {board && board.entries.length === 0 && <li className="col-span-full text-center text-[1.4rem] text-[#9aa3b5]">Zamelduj się w aplikacji i typuj — Twoje imię może być tutaj!</li>}
      </ol>
      <footer className="mt-8 text-center text-[#9aa3b5]">{branding.appName} · punkty x1.5 na stadionie{branding.sponsor ? ` · partner: ${branding.sponsor}` : ''}</footer>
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
        <p className="my-1.5 text-[clamp(1.4rem,3.4vw,3rem)] font-extrabold">
          {team.name} · {goal.playerName ?? 'gol'} {goal.minute}'{goal.ownGoal ? ' (sam.)' : ''}
        </p>
        <div className="inline-block rounded-xl bg-black/65 px-[0.8em] py-[0.2em] text-[clamp(1.6rem,4vw,3.4rem)] font-black">
          {match.home.shortName} {match.homeScore} : {match.awayScore} {match.away.shortName}
        </div>
        {song && <div className="animate-pop mt-3 inline-flex items-center gap-2 text-[1.6rem] font-extrabold"><Music size={26} aria-hidden />{song} <span className="text-[1.1rem] font-medium opacity-75">· wybór kibiców</span></div>}
      </div>
      {fans.length > 0 && (
        <>
          <h2 className="celebrants-title m-0 text-[clamp(1.2rem,2.6vw,2.2rem)] text-white">Cieszynka liderów trybun</h2>
          <div className="z-[1] flex items-end gap-[clamp(1rem,3vw,3rem)]">
            {fans.map((e, i) => (
              <div key={e.userId} className="celebrant flex flex-col items-center gap-1.5 text-[clamp(1rem,1.8vw,1.6rem)]" style={{ animationDelay: `${0.8 + i * 0.15}s` }}>
                <div className="jump" style={{ animationDelay: `${i * 0.12}s` }}>
                  {e.avatar ? (
                    <AvatarFigure avatar={e.avatar} photoUrl={e.photoUrl} size={i === 0 ? 170 : 130} celebrate />
                  ) : (
                    <PixelFace url={e.photoUrl} nick={e.nick} size={i === 0 ? 130 : 100} className="rounded-[14px] border-4 border-white" />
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
