import { Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cardApi } from '../../api/endpoints'
import type { Card, MatchDetails } from '../../api/types'
import { Button, Card as Panel, CardTitle, Msg, Muted } from '../../components/ui'
import { listClass } from '../../lib/ui'
import { cn } from '../../lib/cn'

interface Props {
  match: MatchDetails
  card: Card
  onCard: (card: Card) => void
}

const stateLabel = { Pending: 'trwa', Hit: 'gol', Miss: 'bez gola' }

/** "Gol w ciągu 10 minut" — trzyma kibica przy meczu przez całe 90 minut. */
export function FlashPanel({ match, card, onCard }: Props) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const now = useNow()
  const live = match.status === 'FirstHalf' || match.status === 'SecondHalf'
  if (!live && card.flashes.length === 0) return null

  const points = card.mode === 'Stadium' && card.checkedIn ? 90 : 60
  const active = card.flashes.find((f) => f.state === 'Pending')

  async function place() {
    setBusy(true)
    setError(null)
    try {
      onCard(await cardApi.flash(match.id))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel className="border-violet-200">
      <CardTitle icon={Zap} tone="violet" points={`+${points}`}>Flash typ</CardTitle>
      {live && (
        <>
          <Button variant="violet" className="min-h-[52px]" disabled={busy || !card.windows.flash} onClick={place}>
            {active ? `Czekamy na gola… ${countdown(active.expiresAt, now)}` : 'Gol w ciągu 10 minut!'}
          </Button>
          <Muted>Pozostało {card.windows.flashesLeft} z 3 w tym meczu.</Muted>
        </>
      )}
      {card.flashes.length > 0 && (
        <ul className={listClass}>
          {card.flashes.map((f) => (
            <li key={f.id}>
              <span>{new Date(f.placedAt).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })} – {new Date(f.expiresAt).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}</span>
              <strong className={cn(f.state === 'Hit' && 'text-ok', f.state === 'Miss' && 'text-danger', f.state === 'Pending' && 'text-accent-ink')}>{f.points != null ? (f.points > 0 ? `+${f.points}` : '0') : stateLabel[f.state]}</strong>
            </li>
          ))}
        </ul>
      )}
      {error && <Msg>{error}</Msg>}
    </Panel>
  )
}

function countdown(iso: string, now: number) {
  const s = Math.max(0, Math.round((new Date(iso).getTime() - now) / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  return now
}
