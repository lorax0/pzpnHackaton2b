import type { Leaderboard, LeaderboardMode } from '../api/types'
import { session } from '../api/client'
import { modeLabels } from '../lib/format'
import { PixelFace } from './PixelFace'

export function ModeTabs({ mode, onChange }: { mode: LeaderboardMode; onChange: (m: LeaderboardMode) => void }) {
  return (
    <div className="tabs">
      {(Object.keys(modeLabels) as LeaderboardMode[]).map((m) => (
        <button key={m} className={m === mode ? 'active' : ''} onClick={() => onChange(m)}>
          {modeLabels[m]}
        </button>
      ))}
    </div>
  )
}

export function LeaderboardTable({ board, unit = 'pkt' }: { board: Leaderboard | null; unit?: string }) {
  if (!board) return <p className="muted">Ładowanie…</p>
  if (board.entries.length === 0) return <p className="muted">Nikt jeszcze nie zdobył punktów.</p>

  const meInTop = board.entries.some((e) => e.userId === session.userId)
  return (
    <ol className="leaderboard">
      {board.entries.map((e) => (
        <li key={e.userId} className={e.userId === session.userId ? 'me' : ''}>
          <span className={`rank r${e.rank}`}>{e.rank}</span>
          <span className="nick"><PixelFace url={e.photoUrl} nick={e.nick} size={26} /> {e.nick}</span>
          <span className="pts">{e.points} {unit}</span>
        </li>
      ))}
      {board.me && !meInTop && (
        <li className="me detached">
          <span className="rank">{board.me.rank}</span>
          <span className="nick">{board.me.nick} (Ty)</span>
          <span className="pts">{board.me.points} {unit}</span>
        </li>
      )}
    </ol>
  )
}
