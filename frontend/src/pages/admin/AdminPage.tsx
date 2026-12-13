import { Film, Lock, Plus } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ADMIN_KEY_INVALID, ApiError, session } from '../../api/client'
import { adminApi, matchesApi } from '../../api/endpoints'
import { Competition, Scoreboard } from '../../components/Scoreboard'
import { usePolling } from '../../hooks/usePolling'
import { BrandingAdmin } from './BrandingAdmin'
import { PollsAdmin } from './PollsAdmin'
import { Button, CardTitle, Input, LinkCard, Msg, Muted, SectionTitle, Select } from '../../components/ui'
import { AdminShell } from './AdminShell'
import { cn } from '../../lib/cn'
import { cardClass } from '../../lib/ui'

export function AdminGate({ children }: { children: React.ReactNode }) {
  const [key, setKey] = useState(session.adminKey ?? '')
  const [ok, setOk] = useState(!!session.adminKey)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const invalid = () => {
      setOk(false)
      setKey('')
      setError('Klucz admina jest nieaktualny — wpisz nowy.')
    }
    window.addEventListener(ADMIN_KEY_INVALID, invalid)
    return () => window.removeEventListener(ADMIN_KEY_INVALID, invalid)
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    session.adminKey = key
    try {
      await adminApi.teams()
      setOk(true)
    } catch (err) {
      session.adminKey = null
      setError(err instanceof ApiError && err.status === 401 ? 'Zły klucz admina.' : (err as Error).message)
    }
  }

  if (ok) return <>{children}</>
  return (
    <form className={cn(cardClass, 'mx-auto mt-16 max-w-[360px] p-5')} onSubmit={submit}>
      <CardTitle icon={Lock}>Panel organizatora</CardTitle>
      <Input type="password" placeholder="Klucz admina" value={key} onChange={(e) => setKey(e.target.value)} autoFocus />
      <Button variant="primary" type="submit">Wejdź</Button>
      {error && <Msg>{error}</Msg>}
    </form>
  )
}

export function AdminPage() {
  const { data: matches, reload } = usePolling(matchesApi.list, 10000)

  return (
    <AdminShell title="Panel organizatora">
      <div className="grid items-start gap-x-6 lg:grid-cols-2">
        <div>
          <LinkCard to="/admin/klipy" icon={Film} title="Klipy „Wklej się w akcję”">
            Wgraj cieszynkę lub akcję bramkową i zaznacz twarz zawodnika
          </LinkCard>
          <SectionTitle>Mecze</SectionTitle>
          {matches?.map((m) => (
            <Link key={m.id} to={`/admin/mecz/${m.id}`} className="group my-2.5 block no-underline">
              <Competition>{m.competition}</Competition>
              <Scoreboard match={m} className="transition-shadow group-hover:border-line-strong group-hover:shadow-lift" />
            </Link>
          ))}
          <CreateMatch onCreated={reload} />
        </div>
        <div>
          <PollsAdmin />
          <BrandingAdmin />
        </div>
      </div>
    </AdminShell>
  )
}

function CreateMatch({ onCreated }: { onCreated: () => void }) {
  const { data: teams } = usePolling(adminApi.teams, 0)
  const [homeTeamId, setHome] = useState(0)
  const [awayTeamId, setAway] = useState(0)
  const [kickoff, setKickoff] = useState(() => new Date(Date.now() + 3600_000).toISOString().slice(0, 16))
  const [competition, setCompetition] = useState('Mecz towarzyski')
  const [msg, setMsg] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await adminApi.createMatch({
        homeTeamId,
        awayTeamId,
        kickoffAt: new Date(kickoff).toISOString(),
        competition,
        stadiumName: 'PGE Narodowy',
        stadiumLat: 52.2395,
        stadiumLng: 21.0458,
      })
      setMsg('Mecz dodany.')
      onCreated()
    } catch (err) {
      setMsg((err as Error).message)
    }
  }

  return (
    <form className={cardClass} onSubmit={submit}>
      <CardTitle icon={Plus}>Nowy mecz (PGE Narodowy)</CardTitle>
      <div className="flex gap-2">
        <Select value={homeTeamId} onChange={(e) => setHome(Number(e.target.value))}>
          <option value={0}>Gospodarz</option>
          {teams?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </Select>
        <Select value={awayTeamId} onChange={(e) => setAway(Number(e.target.value))}>
          <option value={0}>Gość</option>
          {teams?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </Select>
      </div>
      <Input type="datetime-local" value={kickoff} onChange={(e) => setKickoff(e.target.value)} />
      <Input value={competition} onChange={(e) => setCompetition(e.target.value)} placeholder="Rozgrywki" />
      <Button type="submit" variant="primary" disabled={!homeTeamId || !awayTeamId}>Dodaj mecz</Button>
      {msg && <Muted>{msg}</Muted>}
    </form>
  )
}
