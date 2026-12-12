import { useSearchParams } from 'react-router'
import { PenaltyGame } from './PenaltyGame'
import { QuizGame } from './QuizGame'

const tabs = { quiz: '🧠 Kto to?', karne: '🥅 Rzuty karne' } as const
type Tab = keyof typeof tabs

export function GamesPage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('gra') === 'karne' ? 'karne' : 'quiz'

  return (
    <>
      <div className="tabs">
        {(Object.keys(tabs) as Tab[]).map((t) => (
          <button key={t} className={t === tab ? 'active' : ''} onClick={() => setParams({ gra: t })}>
            {tabs[t]}
          </button>
        ))}
      </div>
      {tab === 'quiz' ? <QuizGame /> : <PenaltyGame />}
    </>
  )
}
