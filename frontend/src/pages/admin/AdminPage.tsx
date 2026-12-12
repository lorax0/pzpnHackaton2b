import { ChevronRight, Film } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { session } from '../../api/client'
import { adminApi, matchesApi } from '../../api/endpoints'
import { Scoreboard } from '../../components/Scoreboard'
import { usePolling } from '../../hooks/usePolling'
import { BrandingAdmin } from './BrandingAdmin'
import { PollsAdmin } from './PollsAdmin'

export function AdminGate({ children }: { children: React.ReactNode }) {
  const [key, setKey] = useState(session.adminKey ?? '')
  const [ok, setOk] = useState(!!session.adminKey)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    session.adminKey = key
    try {
      await adminApi.teams()
      setOk(true)
    } catch (err) {
      session.adminKey = null
      setError((err as Error).message)
    }
  }

  if (ok) return <>{children}</>
  return (
    <form className="card admin-gate" onSubmit={submit}>
      <h2>Panel organizatora</h2>
      <input type="password" placeholder="Klucz admina" value={key} onChange={(e) => setKey(e.target.value)} autoFocus />
      <button className="primary" type="submit">Wejdź</button>
      {error && <p className="error">{error}</p>}
    </form>
  )
}

export function AdminPage() {
  const { data: matches, reload } = usePolling(matchesApi.list, 10000)

  return (
    <div className="admin">
      <h1>Panel organizatora</h1>
      <Link to="/admin/klipy" className="card cta">
        <span className="card-icon"><Film size={18} className="icon" aria-hidden /></span>
        <div>
          <strong>Klipy „Wklej się w akcję”</strong>
          <span className="muted small">Wgraj cieszynkę lub akcję bramkową i zaznacz twarz zawodnika</span>
        </div>
        <ChevronRight size={18} className="chev" aria-hidden />
      </Link>
      <section>
        <h2>Mecze</h2>
        {matches?.map((m) => (
          <Link key={m.id} to={`/admin/mecz/${m.id}`} className="match-link">
            <Scoreboard match={m} />
          </Link>
        ))}
      </section>
      <CreateMatch onCreated={reload} />
      <PollsAdmin />
      <BrandingAdmin />
    </div>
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
      setMsg('Mecz dodany ')
      onCreated()
    } catch (err) {
      setMsg((err as Error).message)
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h3>Nowy mecz (PGE Narodowy)</h3>
      <div className="row">
        <select value={homeTeamId} onChange={(e) => setHome(Number(e.target.value))}>
          <option value={0}>Gospodarz</option>
          {teams?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select value={awayTeamId} onChange={(e) => setAway(Number(e.target.value))}>
          <option value={0}>Gość</option>
          {teams?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>
      <input type="datetime-local" value={kickoff} onChange={(e) => setKickoff(e.target.value)} />
      <input value={competition} onChange={(e) => setCompetition(e.target.value)} placeholder="Rozgrywki" />
      <button className="primary" disabled={!homeTeamId || !awayTeamId}>Dodaj mecz</button>
      {msg && <p className="small">{msg}</p>}
    </form>
  )
}
