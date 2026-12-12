import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

/** Pasek nad grą: seria/limit po lewej, rekordy po prawej. */
export function GameHeader({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="mb-1.5 flex items-center justify-between gap-2 text-[0.9rem]">
      <span className="inline-flex items-center gap-1.5">{left}</span>
      <span className="text-right text-[0.84rem] text-muted">{right}</span>
    </div>
  )
}

/** Kropki serii: ✓ trafione, ✗ pudło, puste = jeszcze nie było. */
export function KickDots({ results, size = 'md', labels }: { results: (boolean | null)[]; size?: 'xs' | 'sm' | 'md'; labels?: boolean }) {
  const dim = { xs: 'size-4 text-[0.62rem]', sm: 'size-[22px] text-[0.7rem]', md: 'size-8 text-[0.85rem]' }[size]
  return (
    <div className={cn('flex flex-nowrap justify-center', size === 'md' ? 'gap-2' : 'gap-0.5')}>
      {results.map((r, i) => (
        <span
          key={i}
          className={cn('grid place-items-center rounded-full font-semibold', dim, r == null ? 'bg-surface-2 text-muted' : r ? 'bg-ok-soft text-ok' : 'bg-danger-soft text-danger')}
        >
          {r == null ? (labels ? i + 1 : '') : r ? '✓' : '✗'}
        </span>
      ))}
    </div>
  )
}

/** Odliczanie czasu na ruch — zielone, w ostatnich 5 s czerwone. */
export function TimerBar({ left, total, children }: { left: number; total: number; children: ReactNode }) {
  return (
    <div className="relative h-[26px] overflow-hidden rounded-full bg-surface-2">
      <div
        className={cn('absolute inset-y-0 left-0 transition-[width] duration-200 ease-linear', left < 5000 ? 'bg-brand/30' : 'bg-ok/30')}
        style={{ width: `${(100 * left) / total}%` }}
      />
      <span className="relative block text-center text-[0.8rem] leading-[26px] font-semibold">{children}</span>
    </div>
  )
}

/** Wynik końcowy gry. */
export function GameResult({ title, win, children }: { title: ReactNode; win?: boolean; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <div className={cn('text-[1.6rem] font-bold', win && 'text-ok')}>{title}</div>
      {children}
    </div>
  )
}

/** Tablica wyniku pojedynku: Ty · wynik · rywal. */
export function DuelScore({ me, opponent, score, meExtra, opponentExtra }: { me: ReactNode; opponent: ReactNode; score: ReactNode; meExtra?: ReactNode; opponentExtra?: ReactNode }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
      <div className="flex min-w-0 flex-col items-center gap-1.5"><strong className="max-w-full truncate">{me}</strong>{meExtra}</div>
      <div className="text-[2rem] font-bold tabular-nums">{score}</div>
      <div className="flex min-w-0 flex-col items-center gap-1.5"><strong className="max-w-full truncate">{opponent}</strong>{opponentExtra}</div>
    </div>
  )
}
