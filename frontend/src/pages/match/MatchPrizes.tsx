import { Trophy } from 'lucide-react'
import { prizesApi } from '../../api/endpoints'
import { usePolling } from '../../hooks/usePolling'
import { Card, CardTitle, Muted, RankBadge } from '../../components/ui'
import { cn } from '../../lib/cn'

/** Podium meczu z nagrodami (po rozliczeniu). Zwycięzca widzi swój kod vouchera. */
export function MatchPrizes({ matchId }: { matchId: number }) {
  const { data: prizes } = usePolling(() => prizesApi.match(matchId), 0, [matchId])
  if (!prizes || prizes.length === 0) return null
  const mine = prizes.filter((p) => p.mine)

  return (
    <Card>
      <CardTitle icon={Trophy} tone="accent">Nagrody meczu</CardTitle>
      {mine.map((p) => (
        <div key={`${p.mode}-${p.rank}`} className="flex items-center gap-3 rounded-lg border border-accent bg-accent-soft p-3">
          <span className="grid size-13 shrink-0 place-items-center rounded-xl bg-surface text-[1.8rem]">{p.emoji}</span>
          <div className="flex flex-col gap-0.5">
            <strong>Gratulacje! {p.rank}. miejsce w Lidze {p.mode === 'Stadium' ? 'Stadionowej' : 'Kanapowej'}</strong>
            <p>{p.title}</p>
            <code className="font-mono text-[1.1rem] font-bold tracking-[0.08em]">{p.code}</code>
            <Muted>Kod znajdziesz też w zakładce Nagrody, w sekcji Moje.</Muted>
          </div>
        </div>
      ))}
      <Muted>Przy remisie punktowym wyżej jest ten, kto wcześniej zameldował się na mecz.</Muted>
      <div className="grid grid-cols-2 gap-3">
        {(['Stadium', 'Couch'] as const).map((mode) => (
          <div key={mode}>
            <h4 className="mb-1.5 text-[0.85rem] font-semibold text-muted">{mode === 'Stadium' ? 'Stadion' : 'Kanapa'}</h4>
            <ol className="grid gap-2">
              {prizes.filter((p) => p.mode === mode).map((p) => (
                <li key={p.rank} className={cn('flex flex-col text-[0.86rem]', p.mine && 'font-semibold text-brand-dark')}>
                  <span className="flex items-center gap-1.5"><RankBadge rank={p.rank} className="mx-0 size-[18px] text-[0.68rem]" />{p.nick} · {p.points} pkt</span>
                  <span className="text-[0.84rem] text-muted">{p.emoji} {p.title}</span>
                </li>
              ))}
              {!prizes.some((p) => p.mode === mode) && <li className="text-[0.84rem] text-muted">Brak zameldowanych z punktami.</li>}
            </ol>
          </div>
        ))}
      </div>
    </Card>
  )
}
