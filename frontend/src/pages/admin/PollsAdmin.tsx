import { X } from 'lucide-react'
import { useState } from 'react'
import { pollsApi } from '../../api/endpoints'
import type { FanPoll } from '../../api/types'
import { PollCard } from '../../components/PollsPanel'
import { pollKindLabels } from '../../lib/format'
import { usePolling } from '../../hooks/usePolling'

const presets: { kind: FanPoll['kind']; question: string; options: string[] }[] = [
  {
    kind: 'GoalSong',
    question: 'Która piosenka ma lecieć na stadionie po golu Polaków?',
    options: ['Seven Nation Army – The White Stripes', 'Song 2 – Blur', 'Freed from Desire – Gala', 'Zombie Nation – Kernkraft 400'],
  },
  { kind: 'GoalOfMonth', question: 'Który gol był najładniejszy w tym miesiącu?', options: ['', '', ''] },
  { kind: 'Other', question: 'Jaką oprawę przygotować na następny mecz?', options: ['Kartoniada biało-czerwona', 'Wielka sektorówka z orłem', 'Szaliki w górę przy hymnie'] },
]

/** Panel organizatora: głosowania kibiców (piosenka po golu, gol miesiąca…). */
export function PollsAdmin() {
  const { data: polls, reload } = usePolling(pollsApi.all, 5000)
  const [kind, setKind] = useState<FanPoll['kind']>('GoalSong')
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState<string[]>(['', ''])
  const [hours, setHours] = useState(48)
  const [error, setError] = useState<string | null>(null)

  async function act(fn: () => Promise<unknown>) {
    setError(null)
    try {
      await fn()
      reload()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault()
    await act(async () => {
      await pollsApi.create({ kind, question, options: options.map((o) => o.trim()).filter(Boolean), durationHours: hours })
      setQuestion('')
      setOptions(['', ''])
    })
  }

  return (
    <section>
      <h2>Głosowania kibiców</h2>
      <form className="card form" onSubmit={create}>
        <div className="row">
          {presets.map((p) => (
            <button key={p.question} type="button" className="ghost small" onClick={() => { setKind(p.kind); setQuestion(p.question); setOptions(p.options) }}>
              {pollKindLabels[p.kind]}
            </button>
          ))}
        </div>
        <select value={kind} onChange={(e) => setKind(e.target.value as FanPoll['kind'])}>
          {Object.entries(pollKindLabels).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <input placeholder="Pytanie" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={140} />
        {options.map((o, i) => (
          <div className="row" key={i}>
            <input placeholder={`Opcja ${i + 1}`} value={o} maxLength={80} onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} />
            {options.length > 2 && <button type="button" className="ghost" onClick={() => setOptions(options.filter((_, j) => j !== i))} aria-label="Usuń opcję"><X size={16} className="icon" aria-hidden /></button>}
          </div>
        ))}
        {options.length < 6 && <button type="button" className="ghost" onClick={() => setOptions([...options, ''])}>+ opcja</button>}
        <label className="muted small">
          Czas trwania (godziny)
          <input type="number" min={1} max={720} value={hours} onChange={(e) => setHours(Number(e.target.value))} />
        </label>
        <button className="primary" type="submit">Opublikuj głosowanie</button>
        {error && <p className="error">{error}</p>}
      </form>
      {polls?.map((p) => (
        <div key={p.id}>
          <PollCard poll={p} />
          <div className="row">
            {p.open && <button onClick={() => act(() => pollsApi.close(p.id))}>Zamknij teraz</button>}
            <button className="ghost" onClick={() => confirm('Usunąć głosowanie razem z głosami?') && act(() => pollsApi.remove(p.id))}>Usuń</button>
          </div>
        </div>
      ))}
    </section>
  )
}
