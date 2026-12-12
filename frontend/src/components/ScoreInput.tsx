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
    <div className="stepper">
      <button type="button" disabled={disabled || value <= min} onClick={() => onChange(value - 1)}>−</button>
      <strong>{value}</strong>
      <button type="button" disabled={disabled || value >= 20} onClick={() => onChange(value + 1)}>+</button>
    </div>
  )
}

export function ScoreInput({ home, away, onChange, minHome = 0, minAway = 0, disabled }: Props) {
  return (
    <div className="score-input">
      <Stepper value={home} min={minHome} disabled={disabled} onChange={(v) => onChange(v, away)} />
      <span>:</span>
      <Stepper value={away} min={minAway} disabled={disabled} onChange={(v) => onChange(home, v)} />
    </div>
  )
}
