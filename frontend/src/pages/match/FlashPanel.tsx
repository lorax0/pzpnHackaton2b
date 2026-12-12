import { Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cardApi } from '../../api/endpoints'
import type { Card, MatchDetails } from '../../api/types'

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
    <section className="card flash">
      <h3><Zap size={18} className="icon" aria-hidden />Flash typ <em>+{points}</em></h3>
      {live && (
        <>
          <button className="flash-btn" disabled={busy || !card.windows.flash} onClick={place}>
            {active ? `Czekamy na gola… ${countdown(active.expiresAt, now)}` : 'Gol w ciągu 10 minut!'}
          </button>
          <p className="muted small">Pozostało {card.windows.flashesLeft} z 3 w tym meczu.</p>
        </>
      )}
      {card.flashes.length > 0 && (
        <ul className="history">
          {card.flashes.map((f) => (
            <li key={f.id}>
              <span>{new Date(f.placedAt).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })} – {new Date(f.expiresAt).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}</span>
              <strong className={`flash-${f.state.toLowerCase()}`}>{f.points != null ? (f.points > 0 ? `+${f.points}` : '✗') : stateLabel[f.state]}</strong>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="error">{error}</p>}
    </section>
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
