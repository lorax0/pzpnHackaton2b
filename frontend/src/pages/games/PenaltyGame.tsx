import { useState } from 'react'
import { penaltyApi } from '../../api/endpoints'
import type { PenaltyKick, PenaltyState } from '../../api/types'
import { usePolling } from '../../hooks/usePolling'
import { useUser } from '../../hooks/UserContext'
import { Card, Msg, Muted } from '../../components/ui'
import { GameHeader, GameResult, KickDots } from './parts'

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

  if (!state) return <Muted className="text-[0.92rem]">Ładowanie…</Muted>
  const series = finished ?? state.current
  const kicks = series?.kicks ?? []
  const capReached = state.pointsToday >= state.dailyCap

  return (
    <>
      <GameHeader
        left={<>Dziś: <strong>{state.pointsToday}/{state.dailyCap}</strong> pkt</>}
        right={`serie: ${state.shootoutsToday} · najlepsza: ${state.bestGoalsToday}/${SHOTS}`}
      />

      <Card>
        <KickDots labels results={Array.from({ length: SHOTS }, (_, i) => (i < kicks.length ? kicks[i].goal : null))} />

        <div className="goal-frame">
          {[0, 1, 2, 3, 4].map((z) => (
            <button key={z} className={`zone z${z}`} disabled={busy} onClick={() => shoot(z)} aria-label={ZONE_NAMES[z]}>
              {anim?.shotZone === z && <span key={kicks.length} className="ball">⚽</span>}
            </button>
          ))}
          <span className={`keeper k${anim?.keeperZone ?? 'idle'}`}>🧤</span>
        </div>

        <div className="min-h-6 text-center">
          {anim ? (
            anim.goal ? (
              <strong className="text-ok">GOOOL! ({ZONE_NAMES[anim.shotZone]})</strong>
            ) : (
              <strong className="text-danger">Obronił!</strong>
            )
          ) : (
            <span className="text-muted">Kliknij strefę bramki, żeby strzelić.</span>
          )}
        </div>

        {finished && (
          <GameResult win title={`${finished.goals}/${SHOTS} goli`}>
            <p>{finished.points > 0 ? `+${finished.points} pkt` : 'Dzienny limit punktów osiągnięty — to był trening.'}</p>
            <Muted>Strzel jeszcze raz, żeby zacząć nową serię.</Muted>
          </GameResult>
        )}
        {capReached && !finished && <Muted>Limit punktów na dziś wyczerpany — możesz dalej trenować.</Muted>}
        {error && <Msg>{error}</Msg>}
      </Card>
    </>
  )
}
