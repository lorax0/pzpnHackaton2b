import { questionsApi } from '../api/endpoints'
import type { Question } from '../api/types'
import { usePolling } from '../hooks/usePolling'
import { mmss, secondsLeft, useNow } from '../hooks/useNow'
import { getBranding } from '../lib/branding'

const SHOW_RESULT_MS = 3 * 60 * 1000

/**
 * Belka z pytaniem specjalnym na telebim / nakładkę TV: otwarte pytanie z odliczaniem,
 * a przez 3 minuty po zamknięciu — wyniki głosowania.
 */
export function QuestionBanner({ matchId, audience }: { matchId: number; audience: 'stadium' | 'tv' }) {
  const { data } = usePolling(() => questionsApi.list(matchId), 5000, [matchId])
  const now = useNow()
  const visible = (data ?? []).filter((q) => audience === 'stadium' || q.audience === 'All')

  const open = visible.find((q) => q.state === 'Open' && secondsLeft(q.closesAt, now) > 0)
  const recent = visible.find((q) => q.state !== 'Open' && now - new Date(q.closesAt).getTime() < SHOW_RESULT_MS && q.totalAnswers > 0)
  const q: Question | undefined = open ?? recent
  if (!q) return null

  return (
    <div className={`question-banner ${audience}${open ? ' open' : ''}`}>
      <div className="qb-head">
        <span className="qb-label">❓ PYTANIE SPECJALNE{q.audience === 'Stadium' ? ' · TYLKO DLA TRYBUN' : ''}</span>
        {q.sponsor && <span className="qb-sponsor">sponsor: <strong>{q.sponsor}</strong></span>}
        {open && <span className="qb-timer">⏱ {mmss(secondsLeft(q.closesAt, now))}</span>}
      </div>
      <div className="qb-text">{q.text}</div>
      {open ? (
        <div className="qb-options">
          {q.options.map((o, i) => <span key={i}>{String.fromCharCode(65 + i)}. {o}</span>)}
          <em>Odpowiadaj w aplikacji {getBranding().appName} · +{q.points} pkt</em>
        </div>
      ) : (
        <div className="qb-results">
          {q.options.map((o, i) => (
            <div key={i} className={q.correctOption === i ? 'correct' : ''}>
              <div className="bar" style={{ width: `${q.results?.[i] ?? 0}%` }} />
              <span>{q.correctOption === i ? '✅ ' : ''}{o}</span>
              <strong>{q.results?.[i] ?? 0}%</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
