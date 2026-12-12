import { CircleCheck, CircleDot, Clock, Lock, Star } from 'lucide-react'
import { useEffect, useState } from 'react'
import { questionsApi } from '../../api/endpoints'
import type { Question } from '../../api/types'
import { usePolling } from '../../hooks/usePolling'
import { mmss, secondsLeft, useNow } from '../../hooks/useNow'
import { useUser } from '../../hooks/UserContext'

/** Pytania specjalne na żywo (w tym tylko dla stadionu i sponsorowane). */
export function QuestionsPanel({ matchId }: { matchId: number }) {
  const { data, setData } = usePolling(() => questionsApi.list(matchId), 5000, [matchId])
  if (!data || data.length === 0) return null

  // Otwarte na górze, potem najnowsze rozstrzygnięte.
  const sorted = [...data].sort((a, b) => Number(b.state === 'Open') - Number(a.state === 'Open'))
  const update = (q: Question) => setData(data.map((x) => (x.id === q.id ? q : x)))

  return (
    <section className="questions">
      <h2>Pytania specjalne</h2>
      {sorted.slice(0, 4).map((q) => (
        <QuestionCard key={q.id} matchId={matchId} q={q} onUpdate={update} />
      ))}
    </section>
  )
}

function QuestionCard({ matchId, q, onUpdate }: { matchId: number; q: Question; onUpdate: (q: Question) => void }) {
  const { refresh } = useUser()
  const now = useNow()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const left = secondsLeft(q.closesAt, now)
  const open = q.state === 'Open' && left > 0

  async function answer(option: number) {
    setBusy(true)
    setError(null)
    try {
      onUpdate(await questionsApi.answer(matchId, q.id, option))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  // Po rozstrzygnięciu (z wygraną) odśwież raz saldo XP w nagłówku.
  const won = q.state === 'Resolved' && (q.myPoints ?? 0) > 0
  useEffect(() => {
    if (won) void refresh()
  }, [won, refresh])

  return (
    <div className={`card question q-${q.state.toLowerCase()}${q.sponsor ? ' sponsored' : ''}`}>
      {q.sponsor && <div className="sponsor-ribbon"><Star size={14} className="icon" aria-hidden />Pytanie sponsoruje <strong>{q.sponsor}</strong></div>}
      <div className="question-meta">
        {q.audience === 'Stadium' && <span className="pill stadium">Tylko stadion</span>}
        <span className="pill">+{q.points} pkt</span>
        {open ? <span className="pill timer"><Clock size={12} className="icon" aria-hidden />{mmss(left)}</span> : <span className="pill muted">{q.state === 'Resolved' ? 'Rozstrzygnięte' : 'Zamknięte'}</span>}
      </div>
      <h3>{q.text}</h3>

      <div className="options">
        {q.options.map((o, i) => {
          const pct = q.results?.[i]
          const classes = [
            'option',
            q.myOption === i ? 'mine' : '',
            q.correctOption === i ? 'correct' : '',
            q.correctOption !== null && q.myOption === i && q.correctOption !== i ? 'wrong' : '',
          ].join(' ')
          return q.results ? (
            <div key={i} className={classes}>
              <div className="bar" style={{ width: `${pct}%` }} />
              <span>{q.correctOption === i ? <CircleCheck size={15} className="icon ok" aria-hidden /> : q.myOption === i ? <CircleDot size={15} className="icon" aria-hidden /> : null}{o}</span>
              <strong>{pct}%</strong>
            </div>
          ) : (
            <button key={i} className={classes} disabled={!q.canAnswer || busy || !open} onClick={() => answer(i)}>
              {o}
            </button>
          )
        })}
      </div>

      {q.lockReason && q.myOption === null && open && <p className="muted small inline-icon"><Lock size={14} className="icon" aria-hidden />{q.lockReason}</p>}
      {q.myOption !== null && q.state !== 'Resolved' && <p className="muted small">Głos oddany · odpowiedzi: {q.totalAnswers}</p>}
      {q.state === 'Resolved' && q.myOption !== null && (
        <p className={q.myPoints ? 'success' : 'muted'}>{q.myPoints ? `Trafione: +${q.myPoints} pkt` : 'Tym razem pudło.'}</p>
      )}
      {error && <p className="error small">{error}</p>}
    </div>
  )
}
