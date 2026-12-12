import type { Leaderboard, LeaderboardMode } from '../api/types'
import { session } from '../api/client'
import { modeLabels } from '../lib/format'
import { PixelFace } from './PixelFace'
import { Muted, RankBadge, Tabs } from '../components/ui'
import { cn } from '../lib/cn'

export function ModeTabs({ mode, onChange }: { mode: LeaderboardMode; onChange: (m: LeaderboardMode) => void }) {
  return <Tabs items={(Object.keys(modeLabels) as LeaderboardMode[]).map((m) => [m, modeLabels[m]] as const)} value={mode} onChange={onChange} />
}

const row = 'grid grid-cols-[32px_1fr_auto] items-center gap-2.5 border-b border-line px-3.5 py-2.5 last:border-b-0'
const me = 'bg-brand-soft shadow-[inset_3px_0_0_var(--red)]'

export function LeaderboardTable({ board, unit = 'pkt' }: { board: Leaderboard | null; unit?: string }) {
  if (!board) return <Muted>Ładowanie…</Muted>
  if (board.entries.length === 0) return <Muted>Nikt jeszcze nie zdobył punktów.</Muted>

  const meInTop = board.entries.some((e) => e.userId === session.userId)
  return (
    <ol className="overflow-hidden rounded-xl border border-line bg-surface shadow-xs">
      {board.entries.map((e) => (
        <li key={e.userId} className={cn(row, e.userId === session.userId && me)}>
          <RankBadge rank={e.rank} />
          <span className="flex min-w-0 items-center gap-2 font-semibold">
            <PixelFace url={e.photoUrl} nick={e.nick} size={26} />
            <span className="truncate">{e.nick}</span>
          </span>
          <span className="font-bold tabular-nums">{e.points} {unit}</span>
        </li>
      ))}
      {board.me && !meInTop && (
        <li className={cn(row, me, 'border-t border-dashed border-line-strong')}>
          <RankBadge rank={board.me.rank} />
          <span className="truncate font-semibold">{board.me.nick} (Ty)</span>
          <span className="font-bold tabular-nums">{board.me.points} {unit}</span>
        </li>
      )}
    </ol>
  )
}
