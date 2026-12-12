import { useSearchParams } from 'react-router'
import { DuelGame } from './DuelGame'
import { QuizDuelGame } from './QuizDuelGame'

/** PvP z innym kibicem: karne albo pojedynek wiedzy. */
export function PvpHub() {
  const [params, setParams] = useSearchParams()
  const mode = params.get('tryb') === 'karne' ? 'karne' : 'wiedza'
  return (
    <>
      <div className="segmented">
        <button className={mode === 'wiedza' ? 'active' : ''} onClick={() => setParams({ gra: 'pvp', tryb: 'wiedza' })}>🎓 Wiedza</button>
        <button className={mode === 'karne' ? 'active' : ''} onClick={() => setParams({ gra: 'pvp', tryb: 'karne' })}>⚔️ Karne</button>
      </div>
      {mode === 'wiedza' ? <QuizDuelGame /> : <DuelGame />}
    </>
  )
}
