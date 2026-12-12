import { Swords } from 'lucide-react'
import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { cardApi, matchesApi } from '../../api/endpoints'
import type { LeaderboardMode } from '../../api/types'
import { LeaderboardTable, ModeTabs } from '../../components/LeaderboardTable'
import { BackLink, Card, LinkCard, Msg, Muted, SectionTitle } from '../../components/ui'
import { Competition, Scoreboard } from '../../components/Scoreboard'
import { usePolling } from '../../hooks/usePolling'
import { useUser } from '../../hooks/UserContext'
import { CheckInPanel } from './CheckInPanel'
import { FlashPanel } from './FlashPanel'
import { MatchPrizes } from './MatchPrizes'
import { QuestionsPanel } from './QuestionsPanel'
import { WatchRoomPanel } from './WatchRoomPanel'
import { HalfTimeForm, MvpForm, PreMatchForm, PredictionSummary } from './PredictionForms'

export function MatchPage() {
  const id = Number(useParams().id)
  const [params] = useSearchParams()
  const { refresh } = useUser()
  const [mode, setMode] = useState<LeaderboardMode>('All')

  const match = usePolling(() => matchesApi.get(id), 10000, [id])
  const card = usePolling(() => cardApi.get(id), 10000, [id])
  const board = usePolling(() => matchesApi.leaderboard(id, mode, 10), 15000, [id, mode])

  if (match.error) return <Msg>{match.error}</Msg>
  if (!match.data || !card.data) return <Muted className="text-[0.92rem]">Ładowanie karty meczowej…</Muted>

  const m = match.data
  const c = card.data
  const onCard = (next: typeof c) => {
    card.setData(next)
    void refresh()
  }

  return (
    <>
      <BackLink to="/">Mecze</BackLink>
      <Competition>{m.competition} · {m.stadiumName}</Competition>
      <Scoreboard match={m} big />

      <CheckInPanel match={m} card={c} onCard={onCard} scannedCode={params.get('kod')} />

      {c.windows.preMatch && <PreMatchForm key={`pre-${c.id}`} match={m} card={c} onCard={onCard} />}
      {c.windows.halfTime && <HalfTimeForm key={`ht-${c.id}`} match={m} card={c} onCard={onCard} />}
      {m.status === 'HalfTime' && (
        <LinkCard to="/gry?gra=pvp" icon={Swords} title="Przerwa: pojedynek w rzutach karnych">
          Zmierz się z innym kibicem ze stadionu lub z kanapy
        </LinkCard>
      )}
      {c.windows.mvpVote && <MvpForm key={`mvp-${c.id}`} match={m} card={c} onCard={onCard} />}
      <QuestionsPanel matchId={m.id} />
      <FlashPanel match={m} card={c} onCard={onCard} />
      {m.status === 'FirstHalf' && <Muted>W przerwie odblokuje się typ na wynik końcowy.</Muted>}
      {m.status === 'Finished' && <Card className="text-muted">Mecz zakończony — punkty i nagrody za podium pojawią się po rozliczeniu.</Card>}
      {m.status === 'Settled' && <MatchPrizes matchId={m.id} />}

      <WatchRoomPanel match={m} />

      <PredictionSummary match={m} card={c} />

      <section>
        <SectionTitle>Ranking meczu</SectionTitle>
        <ModeTabs mode={mode} onChange={setMode} />
        <LeaderboardTable board={board.data?.mode === mode ? board.data : null} />
      </section>
    </>
  )
}
