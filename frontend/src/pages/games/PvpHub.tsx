import { useSearchParams } from 'react-router'
import { DuelGame } from './DuelGame'
import { QuizDuelGame } from './QuizDuelGame'
import { TabBar, TabButton } from '../../components/ui'

/** PvP z innym kibicem: karne albo pojedynek wiedzy. */
export function PvpHub() {
  const [params, setParams] = useSearchParams()
  const mode = params.get('tryb') === 'karne' ? 'karne' : 'wiedza'
  return (
    <>
      <TabBar>
        <TabButton active={mode === 'wiedza'} onClick={() => setParams({ gra: 'pvp', tryb: 'wiedza' })}>Wiedza</TabButton>
        <TabButton active={mode === 'karne'} onClick={() => setParams({ gra: 'pvp', tryb: 'karne' })}>Karne</TabButton>
      </TabBar>
      {mode === 'wiedza' ? <QuizDuelGame /> : <DuelGame />}
    </>
  )
}
