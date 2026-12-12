import { useSearchParams } from 'react-router'
import { HeadballGame } from './HeadballGame'
import { PenaltyGame } from './PenaltyGame'
import { PvpHub } from './PvpHub'
import { QuizGame } from './QuizGame'
import { TabBar, TabButton } from '../../components/ui'

const tabs = { quiz: 'Kto to?', karne: 'Karne', glowki: 'Główki', pvp: 'PvP' } as const
type Tab = keyof typeof tabs

export function GamesPage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = (Object.keys(tabs) as Tab[]).find((t) => t === params.get('gra')) ?? 'quiz'

  return (
    <>
      <TabBar>
        {(Object.keys(tabs) as Tab[]).map((t) => (
          <TabButton key={t} active={t === tab} onClick={() => setParams({ gra: t })}>
            {tabs[t]}
          </TabButton>
        ))}
      </TabBar>
      {tab === 'quiz' && <QuizGame />}
      {tab === 'karne' && <PenaltyGame />}
      {tab === 'glowki' && <HeadballGame />}
      {tab === 'pvp' && <PvpHub />}
    </>
  )
}
