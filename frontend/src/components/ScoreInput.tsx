import { Button } from '../components/ui'
interface Props {
  home: number
  away: number
  onChange: (home: number, away: number) => void
  minHome?: number
  minAway?: number
  disabled?: boolean
}

function Stepper({ value, min, onChange, disabled }: { value: number; min: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <Button size="icon" className="size-10 rounded-full text-xl" disabled={disabled || value <= min} onClick={() => onChange(value - 1)} aria-label="Mniej">−</Button>
      <strong className="min-w-[1.6ch] text-center tabular-nums">{value}</strong>
      <Button size="icon" className="size-10 rounded-full text-xl" disabled={disabled || value >= 20} onClick={() => onChange(value + 1)} aria-label="Więcej">+</Button>
    </div>
  )
}

export function ScoreInput({ home, away, onChange, minHome = 0, minAway = 0, disabled }: Props) {
  return (
    <div className="flex items-center justify-center gap-3 text-[1.6rem] font-bold">
      <Stepper value={home} min={minHome} disabled={disabled} onChange={(v) => onChange(v, away)} />
      <span className="text-muted">:</span>
      <Stepper value={away} min={minAway} disabled={disabled} onChange={(v) => onChange(home, v)} />
    </div>
  )
}
