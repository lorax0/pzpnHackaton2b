import { useEffect, useState } from 'react'
import { quizDuelApi } from '../../api/endpoints'
import type { QuizDuel } from '../../api/types'
import { useUser } from '../../hooks/UserContext'

const LETTERS = ['A', 'B', 'C', 'D']

/**
 * Pojedynek wiedzy: obaj kibice dostają te same pytania o kadrę w tym samym momencie.
 * Poprawna odpowiedź = 50 pkt + do 50 za szybkość. Zegar trzyma serwer (korygujemy przesunięcie czasu).
 */
export function QuizDuelGame() {
  const { refresh } = useUser()
  const [duel, setDuel] = useState<QuizDuel | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [offset, setOffset] = useState(0) // serverNow - Date.now()
  const now = useTick(100) + offset

  const accept = (d: QuizDuel | null) => {
    if (d) setOffset(new Date(d.serverNow).getTime() - Date.now())
    setDuel(d)
  }

  useEffect(() => {
    void quizDuelApi.active().then((d) => {
      accept(d ?? null)
      setLoaded(true)
    })
  }, [])

  const live = duel?.status === 'Waiting' || duel?.status === 'Active'
  const duelId = duel?.id
  useEffect(() => {
    if (!live || !duelId) return
    const t = setInterval(() => void quizDuelApi.get(duelId).then(accept).catch(() => {}), 700)
    return () => clearInterval(t)
  }, [live, duelId])

  useEffect(() => {
    if (duel?.status === 'Finished') void refresh()
  }, [duel?.status, refresh])

  async function run(fn: () => Promise<QuizDuel>) {
    setError(null)
    setBusy(true)
    try {
      accept(await fn())
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!loaded) return <p className="muted">Ładowanie…</p>

  if (!duel || duel.status === 'Cancelled') {
    return (
      <section className="card">
        <h3>🎓 Pojedynek wiedzy o kadrze</h3>
        <p className="muted small">
          5 pytań o reprezentację Polski — te same dla Ciebie i rywala, w tej samej chwili. Dobra odpowiedź to 50 pkt
          plus do 50 za szybkość. Wygrana +40, remis +20, porażka +10 XP.
        </p>
        <button className="primary" onClick={() => run(quizDuelApi.queue)} disabled={busy}>Szukaj przeciwnika</button>
        {error && <p className="error">{error}</p>}
      </section>
    )
  }

  if (duel.status === 'Waiting') {
    const botAt = duel.botAvailableAt ? new Date(duel.botAvailableAt).getTime() : null
    const botReady = botAt !== null && now >= botAt
    return (
      <section className="card duel-waiting">
        <div className="spinner">🎓</div>
        <strong>Szukamy kibica do pojedynku na wiedzę…</strong>
        <button disabled={!botReady || busy} onClick={() => run(() => quizDuelApi.bot(duel.id))}>
          🤖 Zagraj z botem{!botReady && botAt ? ` (${Math.ceil((botAt - now) / 1000)} s)` : ''}
        </button>
        <button className="ghost" onClick={() => run(() => quizDuelApi.cancel(duel.id))}>Anuluj</button>
        {error && <p className="error">{error}</p>}
      </section>
    )
  }

  const last = duel.revealed.at(-1)
  const q = duel.question

  return (
    <section className="card qduel">
      <div className="duel-score">
        <div><strong>Ty</strong><RoundDots duel={duel} mine /></div>
        <div className="duel-result">{duel.myScore} : {duel.opponentScore}</div>
        <div><strong>{duel.opponentNick}</strong><RoundDots duel={duel} /></div>
      </div>

      {duel.status === 'Active' && q && (
        <QuestionView
          key={q.round}
          duel={duel}
          now={now}
          busy={busy}
          onAnswer={(choice) => run(() => quizDuelApi.answer(duel.id, q.round, choice))}
        />
      )}

      {duel.status === 'Active' && !q && (
        <>
          {last ? <Reveal r={last} opponent={duel.opponentNick ?? 'Rywal'} /> : <div className="qduel-ready">Przygotuj się!</div>}
          {duel.nextAt && (
            <p className="muted center-text">
              {last ? 'Następne pytanie' : 'Pierwsze pytanie'} za {Math.max(0, Math.ceil((new Date(duel.nextAt).getTime() - now) / 1000))} s…
            </p>
          )}
        </>
      )}

      {duel.status === 'Finished' && (
        <>
          <div className={`quiz-result ${duel.result === 'Win' ? 'win' : ''}`}>
            <div className="big">{duel.result === 'Win' ? '🏆 Wygrana!' : duel.result === 'Draw' ? '🤝 Remis' : '😤 Porażka'}</div>
            <p>{duel.myScore} : {duel.opponentScore} z {duel.opponentNick}</p>
            <p>{duel.pointsAwarded > 0 ? `+${duel.pointsAwarded} XP` : 'Dzienny limit nagradzanych pojedynków osiągnięty.'}</p>
            <button className="primary" onClick={() => run(quizDuelApi.queue)} disabled={busy}>Rewanż z kimś nowym</button>
          </div>
          <details className="qduel-summary">
            <summary>Pokaż odpowiedzi</summary>
            {duel.revealed.map((r) => <Reveal key={r.round} r={r} opponent={duel.opponentNick ?? 'Rywal'} compact />)}
          </details>
        </>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  )
}

function QuestionView({ duel, now, busy, onAnswer }: { duel: QuizDuel; now: number; busy: boolean; onAnswer: (c: number) => void }) {
  const q = duel.question!
  const open = new Date(q.openAt).getTime()
  const deadline = new Date(q.deadline).getTime()
  const left = Math.max(0, deadline - now)
  const total = deadline - open
  const answered = q.myChoice !== null
  const potential = 50 + Math.round((50 * left) / total)

  return (
    <div className="qduel-question">
      <div className="duel-round">Pytanie {q.round}/{duel.totalRounds}</div>
      <div className="quiz-timer">
        <div style={{ width: `${(100 * left) / total}%` }} className={left < 4000 ? 'hurry' : ''} />
        <span>{answered ? (q.opponentAnswered ? 'Obaj odpowiedzieli!' : 'Czekam na rywala…') : `${(left / 1000).toFixed(1)} s · do zdobycia ${potential} pkt`}</span>
      </div>
      <h3 className="qduel-text">{q.text}</h3>
      <div className="qduel-options">
        {q.options.map((o, i) => (
          <button
            key={i}
            className={q.myChoice === i ? 'chosen' : ''}
            disabled={answered || busy || left <= 0}
            onClick={() => onAnswer(i)}
          >
            <span className="letter">{LETTERS[i]}</span>{o}
          </button>
        ))}
      </div>
      {!answered && q.opponentAnswered && <p className="muted small center-text">⚡ Rywal już odpowiedział!</p>}
    </div>
  )
}

function Reveal({ r, opponent, compact }: { r: QuizDuel['revealed'][number]; opponent: string; compact?: boolean }) {
  return (
    <div className={`qduel-reveal${compact ? ' compact' : ''}`}>
      {!compact && <div className="duel-round">Pytanie {r.round}</div>}
      <p className="qduel-text">{r.text}</p>
      <div className="qduel-options">
        {r.options.map((o, i) => (
          <div key={i} className={`opt${i === r.correct ? ' correct' : ''}${i === r.myChoice && i !== r.correct ? ' miss' : ''}`}>
            <span className="letter">{LETTERS[i]}</span>
            <span className="otext">{o}</span>
            <span className="who">
              {i === r.myChoice && <span className="tag me">Ty</span>}
              {i === r.opponentChoice && <span className="tag opp">{opponent}</span>}
            </span>
          </div>
        ))}
      </div>
      <p className="qduel-points">
        <span className={r.myPoints > 0 ? 'success' : 'error'}>Ty +{r.myPoints}</span>
        <span className={r.opponentPoints > 0 ? 'success' : 'error'}>{opponent} +{r.opponentPoints}</span>
      </p>
    </div>
  )
}

function RoundDots({ duel, mine }: { duel: QuizDuel; mine?: boolean }) {
  return (
    <div className="kicks small">
      {Array.from({ length: duel.totalRounds }, (_, i) => {
        const r = duel.revealed[i]
        const pts = r ? (mine ? r.myPoints : r.opponentPoints) : null
        return <span key={i} className={pts == null ? '' : pts > 0 ? 'goal' : 'saved'}>{pts == null ? '' : pts > 0 ? '✓' : '✗'}</span>
      })}
    </div>
  )
}

function useTick(ms: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}
