import { ArrowLeft, ChevronRight, Swords } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { cardApi, matchesApi } from '../../api/endpoints'
import type { LeaderboardMode } from '../../api/types'
import { LeaderboardTable, ModeTabs } from '../../components/LeaderboardTable'
import { Scoreboard } from '../../components/Scoreboard'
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

  if (match.error) return <p className="error">{match.error}</p>
  if (!match.data || !card.data) return <p className="muted">Ładowanie karty meczowej…</p>

  const m = match.data
  const c = card.data
  const onCard = (next: typeof c) => {
    card.setData(next)
    void refresh()
  }

  return (
    <>
      <Link to="/" className="back"><ArrowLeft size={16} className="icon" aria-hidden />Mecze</Link>
      <div className="competition">{m.competition} · {m.stadiumName}</div>
      <Scoreboard match={m} big />

      <CheckInPanel match={m} card={c} onCard={onCard} scannedCode={params.get('kod')} />

      {c.windows.preMatch && <PreMatchForm key={`pre-${c.id}`} match={m} card={c} onCard={onCard} />}
      {c.windows.halfTime && <HalfTimeForm key={`ht-${c.id}`} match={m} card={c} onCard={onCard} />}
      {m.status === 'HalfTime' && (
        <Link to="/gry?gra=pvp" className="card cta">
          <span className="card-icon"><Swords size={18} className="icon" aria-hidden /></span>
          <div>
            <strong>Przerwa: pojedynek w rzutach karnych</strong>
            <span className="muted small">Zmierz się z innym kibicem ze stadionu lub z kanapy</span>
          </div>
          <ChevronRight size={18} className="chev" aria-hidden />
        </Link>
      )}
      {c.windows.mvpVote && <MvpForm key={`mvp-${c.id}`} match={m} card={c} onCard={onCard} />}
      <QuestionsPanel matchId={m.id} />
      <FlashPanel match={m} card={c} onCard={onCard} />
      {m.status === 'FirstHalf' && <p className="muted small">W przerwie odblokuje się typ na wynik końcowy.</p>}
      {m.status === 'Finished' && <p className="card muted">Mecz zakończony — punkty i nagrody za podium pojawią się po rozliczeniu.</p>}
      {m.status === 'Settled' && <MatchPrizes matchId={m.id} />}

      <WatchRoomPanel match={m} />

      <PredictionSummary match={m} card={c} />

      <section>
        <h2>Ranking meczu</h2>
        <ModeTabs mode={mode} onChange={setMode} />
        <LeaderboardTable board={board.data?.mode === mode ? board.data : null} />
      </section>
    </>
  )
}
