import type { ReactNode } from 'react'
import type { MatchDetails, MatchSummary } from '../api/types'
import { cn } from '../lib/cn'
import { formatKickoff, isLive, statusLabel } from '../lib/format'

export function TeamBadge({ name, shortName, color, big, screen }: { name: string; shortName: string; color: string; big?: boolean; screen?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1.5 text-center">
      <span
        className={cn(
          'grid place-items-center rounded-full font-bold tracking-wide text-white shadow-[inset_0_0_0_2px_rgb(255_255_255/0.35),0_1px_2px_rgb(16_24_40/0.15)]',
          screen ? 'size-[72px] text-[1.1rem]' : big ? 'size-[60px] text-[0.9rem]' : 'size-11 text-[0.72rem]',
        )}
        style={{ background: color }}
      >
        {shortName}
      </span>
      <span className={cn('font-semibold', screen ? 'text-[1.3rem]' : 'text-[0.9rem]')}>{name}</span>
    </div>
  )
}

export function Competition({ children }: { children: ReactNode }) {
  return <div className="mb-2 text-[0.72rem] font-semibold tracking-wider text-muted uppercase">{children}</div>
}

export function MatchStatus({ status }: { status: MatchSummary['status'] }) {
  const live = isLive(status)
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[0.68rem] font-bold tracking-wider uppercase', live ? 'text-brand' : 'text-muted')}>
      {live && <span className="live-dot" />}
      {statusLabel[status]}
    </span>
  )
}

/** Tablica wyniku. `screen` = wersja na ciemny telebim (bez karty, większa). */
export function Scoreboard({ match, big, screen, className }: { match: MatchSummary | MatchDetails; big?: boolean; screen?: boolean; className?: string }) {
  const started = match.status !== 'Scheduled'
  const goals = 'goals' in match ? match.goals : []
  return (
    <div className={cn('rounded-xl border border-line bg-surface px-4 py-3.5 shadow-xs', big && 'py-4', screen && 'mx-auto mb-8 max-w-[900px] border-0 bg-transparent text-white shadow-none', className)}>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <TeamBadge {...match.home} big={big} screen={screen} />
        <div className="flex min-w-24 flex-col items-center gap-1">
          {started ? (
            <strong className={cn('font-bold tracking-tight tabular-nums', screen ? 'text-[3.4rem]' : big ? 'text-[2.4rem]' : 'text-[1.9rem]')}>
              {match.homeScore} : {match.awayScore}
            </strong>
          ) : (
            <span className="text-center text-[0.88rem] font-semibold">{formatKickoff(match.kickoffAt)}</span>
          )}
          <MatchStatus status={match.status} />
        </div>
        <TeamBadge {...match.away} big={big} screen={screen} />
      </div>
      {goals.length > 0 && (
        <ul className={cn('mt-3 grid grid-cols-2 gap-x-4 gap-y-1 border-t pt-3 text-[0.8rem]', screen ? 'border-white/15 text-white/80' : 'border-line text-ink-2')}>
          {goals.map((g) => (
            <li key={g.id} className={cn('flex items-center gap-1.5', g.teamId === match.home.id ? 'col-start-1' : 'col-start-2 justify-end')}>
              <span className="text-muted tabular-nums">{g.minute}′</span> {g.playerName ?? 'gol'}{g.ownGoal ? ' (sam.)' : ''}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
