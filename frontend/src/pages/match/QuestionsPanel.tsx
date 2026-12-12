import { CircleCheck, CircleDot, Clock, Lock, Star } from 'lucide-react'
import { useEffect, useState } from 'react'
import { questionsApi } from '../../api/endpoints'
import type { Question } from '../../api/types'
import { usePolling } from '../../hooks/usePolling'
import { mmss, secondsLeft, useNow } from '../../hooks/useNow'
import { useUser } from '../../hooks/UserContext'
import { Button, Card, CardTitle, Msg, Muted, Pill, ResultRow, SectionTitle } from '../../components/ui'
import { cn } from '../../lib/cn'

/** Pytania specjalne na żywo (w tym tylko dla stadionu i sponsorowane). */
export function QuestionsPanel({ matchId }: { matchId: number }) {
  const { data, setData } = usePolling(() => questionsApi.list(matchId), 5000, [matchId])
  if (!data || data.length === 0) return null

  // Otwarte na górze, potem najnowsze rozstrzygnięte.
  const sorted = [...data].sort((a, b) => Number(b.state === 'Open') - Number(a.state === 'Open'))
  const update = (q: Question) => setData(data.map((x) => (x.id === q.id ? q : x)))

  return (
    <section>
      <SectionTitle>Pytania specjalne</SectionTitle>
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
    <Card className={cn('relative overflow-hidden', open && 'border-accent', q.sponsor && 'pt-11')}>
      {q.sponsor && <div className="absolute inset-x-0 top-0 flex items-center gap-1.5 border-b border-accent/40 bg-accent-soft px-4 py-1.5 text-[0.76rem] text-accent-ink"><Star size={14} className="shrink-0" aria-hidden />Pytanie sponsoruje <strong>{q.sponsor}</strong></div>}
      <div className="flex flex-wrap gap-1.5">
        {q.audience === 'Stadium' && <Pill tone="brand">Tylko stadion</Pill>}
        <Pill>+{q.points} pkt</Pill>
        {open ? <Pill tone="accent" icon={Clock}>{mmss(left)}</Pill> : <Pill className="text-muted">{q.state === 'Resolved' ? 'Rozstrzygnięte' : 'Zamknięte'}</Pill>}
      </div>
      <CardTitle>{q.text}</CardTitle>

      <div className="grid gap-1.5">
        {q.options.map((o, i) => {
          const pct = q.results?.[i]
          return q.results ? (
            <ResultRow
              key={i}
              pct={pct ?? 0}
              mine={q.myOption === i}
              correct={q.correctOption === i}
              wrong={q.correctOption !== null && q.myOption === i && q.correctOption !== i}
              label={<>{q.correctOption === i ? <CircleCheck size={15} className="text-ok" aria-hidden /> : q.myOption === i ? <CircleDot size={15} aria-hidden /> : null}{o}</>}
              value={`${pct}%`}
            />
          ) : (
            <Button key={i} className="justify-start text-left" disabled={!q.canAnswer || busy || !open} onClick={() => answer(i)}>
              {o}
            </Button>
          )
        })}
      </div>

      {q.lockReason && q.myOption === null && open && <Muted className="flex items-center gap-1.5"><Lock size={14} aria-hidden />{q.lockReason}</Muted>}
      {q.myOption !== null && q.state !== 'Resolved' && <Muted>Głos oddany · odpowiedzi: {q.totalAnswers}</Muted>}
      {q.state === 'Resolved' && q.myOption !== null && (
        q.myPoints ? <Msg ok>Trafione: +{q.myPoints} pkt</Msg> : <Muted>Tym razem pudło.</Muted>
      )}
      {error && <Msg className="text-[0.84rem]">{error}</Msg>}
    </Card>
  )
}
