import type { Player } from '../api/types'
import { playerLabel } from '../lib/format'
import { Select } from '../components/ui'

interface Props {
  value: number | null
  onChange: (id: number | null) => void
  groups: { label: string; players: Player[] }[]
  noneLabel?: string
  disabled?: boolean
}

/** Select zawodnika. Pusta wartość = "noneLabel" (np. "Nikt nie strzeli"). */
export function PlayerSelect({ value, onChange, groups, noneLabel, disabled }: Props) {
  return (
    <Select
      value={value ?? ''}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
    >
      <option value="">{noneLabel ?? '— wybierz —'}</option>
      {groups.map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.players.map((p) => (
            <option key={p.id} value={p.id}>{playerLabel(p)}</option>
          ))}
        </optgroup>
      ))}
    </Select>
  )
}
