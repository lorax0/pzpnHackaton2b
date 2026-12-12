import { useSearchParams } from 'react-router'
import { DuelGame } from './DuelGame'
import { HeadballGame } from './HeadballGame'
import { PenaltyGame } from './PenaltyGame'
import { QuizGame } from './QuizGame'

const tabs = { quiz: '🧠 Kto to?', karne: '🥅 Karne', glowki: '🗣️ Główki', pvp: '⚔️ PvP' } as const
type Tab = keyof typeof tabs

export function GamesPage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = (Object.keys(tabs) as Tab[]).find((t) => t === params.get('gra')) ?? 'quiz'

  return (
    <>
      <div className="tabs">
        {(Object.keys(tabs) as Tab[]).map((t) => (
          <button key={t} className={t === tab ? 'active' : ''} onClick={() => setParams({ gra: t })}>
            {tabs[t]}
          </button>
        ))}
      </div>
      {tab === 'quiz' && <QuizGame />}
      {tab === 'karne' && <PenaltyGame />}
      {tab === 'glowki' && <HeadballGame />}
      {tab === 'pvp' && <DuelGame />}
    </>
  )
}
