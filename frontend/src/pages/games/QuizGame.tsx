import { Flame } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { quizApi } from '../../api/endpoints'
import type { QuizState } from '../../api/types'
import { usePolling } from '../../hooks/usePolling'
import { useUser } from '../../hooks/UserContext'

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

  if (!state) return <p className="muted">Ładowanie quizu…</p>

  return (
    <>
      <div className="streak">
        <span><Flame size={15} className="icon" aria-hidden />Seria: <strong>{state.dailyStreak}</strong> {days(state.dailyStreak)}</span>
        <span className="muted small">rekord {state.bestDailyStreak} · bonusy za 7, 14 i 30 dni</span>
      </div>

      {!state.started && (
        <section className="card">
          <p>Zgadnij piłkarza po podpowiedziach. Każda błędna odpowiedź odsłania kolejną.</p>
          <p className="muted small">Masz <strong>15 sekund</strong> na każdą podpowiedź — bez googlowania! Punkty: {POINTS.join(' / ')}.</p>
          <button className="primary" onClick={() => run(quizApi.start)}>Start</button>
        </section>
      )}

      {state.started && (
        <section className="card quiz" onCopy={(e) => e.preventDefault()} onContextMenu={(e) => e.preventDefault()}>
          {!state.finished && (
            <div className="quiz-timer">
              <div style={{ width: `${(100 * left) / (state.stageSeconds * 1000)}%` }} className={left < 5000 ? 'hurry' : ''} />
              <span>{Math.ceil(left / 1000)} s · za trafienie teraz: {POINTS[state.hints.length - 1]} pkt</span>
            </div>
          )}

          <ol className="hints">
            {state.hints.map((h) => (
              <li key={h.label}>
                <span>{h.label}</span>
                <strong>{h.value}</strong>
              </li>
            ))}
          </ol>

          {state.wrongGuesses.length > 0 && (
            <div className="wrong">{state.wrongGuesses.map((n, i) => <span key={i}>{n}</span>)}</div>
          )}

          {!state.finished && !timedOut && (
            <div className="guess">
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Wpisz nazwisko…"
                autoFocus
                autoComplete="off"
              />
              {suggestions.length > 0 && (
                <ul className="suggestions">
                  {suggestions.map((p) => (
                    <li key={p.id}>
                      <button onClick={() => run(() => quizApi.guess(p.id))}>
                        {p.name} <span className="muted small">{p.team}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {timedOut && !state.finished && <p className="error">Czas minął…</p>}

          {state.finished && (
            <div className={`quiz-result ${state.correct ? 'win' : 'lose'}`}>
              <div className="big">{state.correct ? `+${state.points} pkt` : 'Tym razem nie'}</div>
              <p>To był <strong>{state.answer?.name}</strong> ({state.answerTeam}, #{state.answer?.number}).</p>
              {state.streakBonus && <p className="success">Bonus za serię: +{state.streakBonus} pkt!</p>}
              <p className="muted small">Kolejny zawodnik jutro. Nie przerywaj serii!</p>
            </div>
          )}
          {error && <p className="error">{error}</p>}
        </section>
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
