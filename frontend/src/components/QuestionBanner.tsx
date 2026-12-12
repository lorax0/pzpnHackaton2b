import { questionsApi } from '../api/endpoints'
import type { Question } from '../api/types'
import { usePolling } from '../hooks/usePolling'
import { mmss, secondsLeft, useNow } from '../hooks/useNow'
import { getBranding } from '../lib/branding'
import { cn } from '../lib/cn'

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
    <div
      className={cn(
        'question-banner mx-auto my-4 w-[min(1100px,94vw)] rounded-2xl border-2 border-accent bg-[#10141f] px-6 py-4 text-[#f1f3f7] shadow-[0_10px_40px_#0008]',
        audience === 'tv' && 'absolute bottom-[220px] left-1/2 my-0 w-[min(900px,90vw)] -translate-x-1/2',
        open && 'open',
      )}
    >
      <div className="flex flex-wrap items-center gap-4 font-extrabold">
        <span className="tracking-wider text-accent">PYTANIE SPECJALNE{q.audience === 'Stadium' ? ' · TYLKO DLA TRYBUN' : ''}</span>
        {q.sponsor && <span className="rounded-full bg-accent px-3 py-0.5 text-[0.9em] text-[#2a1f00]">sponsor: <strong>{q.sponsor}</strong></span>}
        {open && <span className="ml-auto tabular-nums">{mmss(secondsLeft(q.closesAt, now))}</span>}
      </div>
      <div className="mt-1.5 mb-2.5 text-[clamp(1.3rem,2.8vw,2.4rem)] font-black">{q.text}</div>
      {open ? (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[clamp(1rem,1.8vw,1.5rem)] font-bold">
          {q.options.map((o, i) => <span key={i}>{String.fromCharCode(65 + i)}. {o}</span>)}
          <em className="w-full text-[0.75em] text-[#9aa3b5] not-italic">Odpowiadaj w aplikacji {getBranding().appName} · +{q.points} pkt</em>
        </div>
      ) : (
        <div className="grid gap-1.5">
          {q.options.map((o, i) => (
            <div key={i} className="relative flex justify-between overflow-hidden rounded-[10px] bg-white/5 px-3 py-1.5 text-[clamp(1rem,1.8vw,1.5rem)] font-bold">
              <div className={cn('absolute inset-y-0 left-0', q.correctOption === i ? 'bg-emerald-500/35' : 'bg-white/10')} style={{ width: `${q.results?.[i] ?? 0}%` }} />
              <span className="relative">{o}</span>
              <strong className="relative">{q.results?.[i] ?? 0}%</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
