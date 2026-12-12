import { Link } from 'react-router'
import { matchesApi } from '../api/endpoints'
import type { MatchSummary } from '../api/types'
import { PollsPanel } from '../components/PollsPanel'
import { Scoreboard } from '../components/Scoreboard'
import { usePolling } from '../hooks/usePolling'
import { isLive } from '../lib/format'
import { Msg, Muted, SectionTitle } from '../components/ui'
import { Competition } from '../components/Scoreboard'

export function MatchesPage() {
  const { data: matches, error } = usePolling(matchesApi.list, 15000)

  if (error) return <Msg>{error}</Msg>
  if (!matches) return <Muted className="text-[0.92rem]">Ładowanie meczów…</Muted>

  const live = matches.filter((m) => isLive(m.status))
  const upcoming = matches.filter((m) => m.status === 'Scheduled')
  const past = matches.filter((m) => m.status === 'Finished' || m.status === 'Settled').reverse()

  return (
    <>
      <Section title="Na żywo" matches={live} />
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
      <SectionTitle>{title}</SectionTitle>
      {matches.map((m) => (
        <Link key={m.id} to={`/mecz/${m.id}`} className="group my-2.5 block no-underline">
          <Competition>{m.competition} · {m.stadiumName}</Competition>
          <Scoreboard match={m} className="transition-shadow group-hover:border-line-strong group-hover:shadow-lift" />
        </Link>
      ))}
    </section>
  )
}
