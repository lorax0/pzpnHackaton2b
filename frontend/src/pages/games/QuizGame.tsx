import { Flame } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { quizApi } from '../../api/endpoints'
import type { QuizState } from '../../api/types'
import { usePolling } from '../../hooks/usePolling'
import { useUser } from '../../hooks/UserContext'
import { Button, Card, Input, Msg, Muted } from '../../components/ui'
import { GameHeader, GameResult, TimerBar } from './parts'

const POINTS = [100, 70, 40, 20]

/** Codzienne "Kto to?" — zgadnij piłkarza po podpowiedziach, 15 s na każdą. */
export function QuizGame() {
  const { refresh } = useUser()
  const { data: state, setData } = usePolling(quizApi.today, 0)
  const { data: players } = usePolling(quizApi.players, 0)
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [localDeadline, setLocalDeadline] = useState<number | null>(null)
  const now = useNow(200)
  const inputRef = useRef<HTMLInputElement>(null)

  // Liczymy czas od momentu otrzymania podpowiedzi (nie ufamy zegarowi telefonu vs serwera).
  function apply(next: QuizState) {
    setData(next)
    setLocalDeadline(next.started && !next.finished ? Date.now() + next.stageSeconds * 1000 : null)
    setQuery('')
    if (next.finished) void refresh()
    else inputRef.current?.focus()
  }

  async function run(fn: () => Promise<QuizState>) {
    setError(null)
    try {
      apply(await fn())
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const left = localDeadline ? Math.max(0, localDeadline - now) : 0
  const timedOut = localDeadline !== null && left === 0
  useEffect(() => {
    // Czas minął — serwer zamknie podejście przy następnym odczycie.
    if (timedOut) {
      const t = setTimeout(() => void run(quizApi.today), 2200)
      return () => clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timedOut])

  const suggestions = useMemo(() => {
    const q = normalize(query)
    if (q.length < 2 || !players) return []
    return players.filter((p) => normalize(p.name).includes(q)).slice(0, 6)
  }, [query, players])

  if (!state) return <Muted className="text-[0.92rem]">Ładowanie quizu…</Muted>

  return (
    <>
      <GameHeader
        left={<><Flame size={15} className="text-brand" aria-hidden />Seria: <strong>{state.dailyStreak}</strong> {days(state.dailyStreak)}</>}
        right={`rekord ${state.bestDailyStreak} · bonusy za 7, 14 i 30 dni`}
      />

      {!state.started && (
        <Card>
          <p>Zgadnij piłkarza po podpowiedziach. Każda błędna odpowiedź odsłania kolejną.</p>
          <Muted>Masz <strong>15 sekund</strong> na każdą podpowiedź — bez googlowania! Punkty: {POINTS.join(' / ')}.</Muted>
          <Button variant="primary" onClick={() => run(quizApi.start)}>Start</Button>
        </Card>
      )}

      {state.started && (
        <Card className="select-none" onCopy={(e) => e.preventDefault()} onContextMenu={(e) => e.preventDefault()}>
          {!state.finished && (
            <TimerBar left={left} total={state.stageSeconds * 1000}>
              {Math.ceil(left / 1000)} s · za trafienie teraz: {POINTS[state.hints.length - 1]} pkt
            </TimerBar>
          )}

          <ol className="flex flex-col gap-1.5">
            {state.hints.map((h) => (
              <li key={h.label} className="animate-reveal flex justify-between gap-2 rounded-lg bg-surface-2 px-3 py-2.5">
                <span className="text-[0.85rem] text-muted">{h.label}</span>
                <strong>{h.value}</strong>
              </li>
            ))}
          </ol>

          {state.wrongGuesses.length > 0 && (
            <div className="flex flex-wrap gap-1.5">{state.wrongGuesses.map((n, i) => <span key={i} className="rounded-md bg-danger-soft px-2 py-0.5 text-[0.82rem] text-danger line-through">{n}</span>)}</div>
          )}

          {!state.finished && !timedOut && (
            <div>
              <Input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Wpisz nazwisko…"
                autoFocus
                autoComplete="off"
              />
              {suggestions.length > 0 && (
                <ul className="mt-1.5 flex flex-col gap-1">
                  {suggestions.map((p) => (
                    <li key={p.id}>
                      <Button className="justify-between" onClick={() => run(() => quizApi.guess(p.id))}>
                        {p.name} <span className="text-[0.84rem] text-muted">{p.team}</span>
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {timedOut && !state.finished && <Msg>Czas minął…</Msg>}

          {state.finished && (
            <GameResult win={!!state.correct} title={state.correct ? `+${state.points} pkt` : 'Tym razem nie'}>
              <p>To był <strong>{state.answer?.name}</strong> ({state.answerTeam}, #{state.answer?.number}).</p>
              {state.streakBonus && <Msg ok>Bonus za serię: +{state.streakBonus} pkt!</Msg>}
              <Muted>Kolejny zawodnik jutro. Nie przerywaj serii!</Muted>
            </GameResult>
          )}
          {error && <Msg>{error}</Msg>}
        </Card>
      )}
    </>
  )
}

const normalize = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/ł/g, 'l')
const days = (n: number) => (n === 1 ? 'dzień' : 'dni')

function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}
