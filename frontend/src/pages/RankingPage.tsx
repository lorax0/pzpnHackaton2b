import { useState } from 'react'
import { leaderboardApi } from '../api/endpoints'
import type { LeaderboardMode } from '../api/types'
import { LeaderboardTable, ModeTabs } from '../components/LeaderboardTable'
import { usePolling } from '../hooks/usePolling'

const descriptions: Record<LeaderboardMode, string> = {
  All: 'Całe XP z sezonu: karty meczowe, check-iny i bonusy. Tu liczy się systematyczność.',
  Stadium: 'Punkty z meczów, na których byłeś na trybunach. Nagrody: bilety VIP, wyjście na murawę, catering.',
  Couch: 'Punkty z meczów oglądanych przed TV. Nagrody: zniżki w e-sklepie, pakiety Orange, kody na delivery.',
}

export function RankingPage() {
  const [mode, setMode] = useState<LeaderboardMode>('All')
  const { data } = usePolling(() => leaderboardApi.season(mode, 50), 30000, [mode])

  return (
    <>
      <h2>Ranking sezonu</h2>
      <ModeTabs mode={mode} onChange={setMode} />
      <p className="muted small">{descriptions[mode]}</p>
      <LeaderboardTable board={data?.mode === mode ? data : null} unit={mode === 'All' ? 'XP' : 'pkt'} />
    </>
  )
}
