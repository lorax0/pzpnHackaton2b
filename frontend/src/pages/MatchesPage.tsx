import { Link } from 'react-router'
import { matchesApi } from '../api/endpoints'
import type { MatchSummary } from '../api/types'
import { PollsPanel } from '../components/PollsPanel'
import { Scoreboard } from '../components/Scoreboard'
import { usePolling } from '../hooks/usePolling'
import { isLive } from '../lib/format'

export function MatchesPage() {
  const { data: matches, error } = usePolling(matchesApi.list, 15000)

  if (error) return <p className="error">{error}</p>
  if (!matches) return <p className="muted">Ładowanie meczów…</p>

  const live = matches.filter((m) => isLive(m.status))
  const upcoming = matches.filter((m) => m.status === 'Scheduled')
  const past = matches.filter((m) => m.status === 'Finished' || m.status === 'Settled').reverse()

  return (
    <>
      <Section title="🔴 Na żywo" matches={live} />
      <Section title="Nadchodzące" matches={upcoming} />
      <PollsPanel />
      <Section title="Zakończone" matches={past} />
    </>
  )
}

function Section({ title, matches }: { title: string; matches: MatchSummary[] }) {
  if (matches.length === 0) return null
  return (
    <section>
      <h2>{title}</h2>
      {matches.map((m) => (
        <Link key={m.id} to={`/mecz/${m.id}`} className="match-link">
          <div className="competition">{m.competition} · {m.stadiumName}</div>
          <Scoreboard match={m} />
        </Link>
      ))}
    </section>
  )
}
