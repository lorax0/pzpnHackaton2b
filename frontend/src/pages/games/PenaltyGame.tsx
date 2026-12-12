import { useState } from 'react'
import { penaltyApi } from '../../api/endpoints'
import type { PenaltyKick, PenaltyState } from '../../api/types'
import { usePolling } from '../../hooks/usePolling'
import { useUser } from '../../hooks/UserContext'

const SHOTS = 5
const ZONE_NAMES = ['lewe okienko', 'prawe okienko', 'środek', 'lewy dół', 'prawy dół']

/** Rzuty karne: 5 strzałów, bramkarza losuje serwer. Max 100 pkt dziennie. */
export function PenaltyGame() {
  const { refresh } = useUser()
  const { data: state, setData } = usePolling(penaltyApi.today, 0)
  const [anim, setAnim] = useState<PenaltyKick | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Po zakończonej serii pokazujemy jej wynik, dopóki kibic nie zacznie nowej.
  const [finished, setFinished] = useState<PenaltyState['current']>(null)

  async function shoot(zone: number) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const next = await penaltyApi.shoot(zone)
      setAnim(next.lastKick)
      setData(next)
      if (next.current?.finished) {
        setFinished(next.current)
        void refresh()
      } else setFinished(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setTimeout(() => setBusy(false), 700)
    }
  }

  if (!state) return <p className="muted">Ładowanie…</p>
  const series = finished ?? state.current
  const kicks = series?.kicks ?? []
  const capReached = state.pointsToday >= state.dailyCap

  return (
    <>
      <div className="streak">
        <span>Dziś: <strong>{state.pointsToday}/{state.dailyCap}</strong> pkt</span>
        <span className="muted small">serie: {state.shootoutsToday} · najlepsza: {state.bestGoalsToday}/{SHOTS}</span>
      </div>

      <section className="card penalty">
        <div className="kicks">
          {Array.from({ length: SHOTS }, (_, i) => (
            <span key={i} className={i < kicks.length ? (kicks[i].goal ? 'goal' : 'saved') : ''}>
              {i < kicks.length ? (kicks[i].goal ? '⚽' : '✗') : i + 1}
            </span>
          ))}
        </div>

        <div className={`goal-frame${busy ? ' busy' : ''}`}>
          {[0, 1, 2, 3, 4].map((z) => (
            <button key={z} className={`zone z${z}`} disabled={busy} onClick={() => shoot(z)} aria-label={ZONE_NAMES[z]}>
              {anim?.shotZone === z && <span key={kicks.length} className="ball">⚽</span>}
            </button>
          ))}
          <span className={`keeper k${anim?.keeperZone ?? 'idle'}`}>🧤</span>
        </div>

        <div className="penalty-msg">
          {anim ? (
            anim.goal ? (
              <strong className="success">GOOOL! ({ZONE_NAMES[anim.shotZone]})</strong>
            ) : (
              <strong className="error">Obronił! 🧤</strong>
            )
          ) : (
            <span className="muted">Kliknij strefę bramki, żeby strzelić.</span>
          )}
        </div>

        {finished && (
          <div className="quiz-result win">
            <div className="big">{finished.goals}/{SHOTS} goli</div>
            <p>{finished.points > 0 ? `+${finished.points} pkt` : 'Dzienny limit punktów osiągnięty — to był trening.'}</p>
            <p className="muted small">Strzel jeszcze raz, żeby zacząć nową serię.</p>
          </div>
        )}
        {capReached && !finished && <p className="muted small">Limit punktów na dziś wyczerpany — możesz dalej trenować.</p>}
        {error && <p className="error">{error}</p>}
      </section>
      <p className="muted small">Wkrótce: pojedynki PvP w przerwie meczu — Ty strzelasz, drugi kibic broni.</p>
    </>
  )
}
