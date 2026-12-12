import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { leaderboardApi, leaguesApi } from '../api/endpoints'
import type { LeaderboardMode } from '../api/types'
import { LeaderboardTable, ModeTabs } from '../components/LeaderboardTable'
import { usePolling } from '../hooks/usePolling'

const descriptions: Record<LeaderboardMode, string> = {
  All: 'Całe XP z sezonu: karty meczowe, check-iny i bonusy. Tu liczy się systematyczność.',
  Stadium: 'Punkty z meczów, na których byłeś na trybunach. Nagrody: bilety VIP, wyjście na murawę, catering.',
  Couch: 'Punkty z meczów oglądanych przed TV. Nagrody: zniżki w e-sklepie, pakiety Orange, kody na delivery.',
}

type View = 'season' | 'leagues'

export function RankingPage() {
  const [view, setView] = useState<View>('season')
  return (
    <>
      <div className="segmented">
        <button className={view === 'season' ? 'active' : ''} onClick={() => setView('season')}>🌍 Ranking sezonu</button>
        <button className={view === 'leagues' ? 'active' : ''} onClick={() => setView('leagues')}>👥 Ligi prywatne</button>
      </div>
      {view === 'season' ? <SeasonRanking /> : <Leagues />}
    </>
  )
}

function SeasonRanking() {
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

function Leagues() {
  const navigate = useNavigate()
  const { data: leagues } = usePolling(() => leaguesApi.mine(), 30000, [])
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<{ id: number }>) {
    setError(null)
    try {
      const league = await action()
      navigate(`/liga/${league.id}`)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <>
      <h2>Ligi prywatne</h2>
      <p className="muted small">Rywalizuj w zamkniętej grupie: znajomi z sektora, z pracy albo z kanapy. Każda liga ma własny ranking.</p>

      {leagues == null ? (
        <p className="muted">Ładowanie…</p>
      ) : leagues.length === 0 ? (
        <p className="muted">Nie należysz jeszcze do żadnej ligi.</p>
      ) : (
        <div className="list">
          {leagues.map((l) => (
            <Link key={l.id} to={`/liga/${l.id}`} className="card league-link">
              <strong>{l.name}</strong>
              <span className="muted small">
                👥 {l.memberCount} · {l.isOwner ? 'Twoja liga' : `założyciel: ${l.ownerNick}`}
              </span>
            </Link>
          ))}
        </div>
      )}

      <form className="card" onSubmit={(e) => { e.preventDefault(); void run(() => leaguesApi.join(code)) }}>
        <h3>🔑 Dołącz kodem</h3>
        <div className="row">
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="np. AT8RC5" maxLength={6} className="code-input" />
          <button className="primary" disabled={code.trim().length !== 6}>Dołącz</button>
        </div>
      </form>

      <form className="card" onSubmit={(e) => { e.preventDefault(); void run(() => leaguesApi.create(name)) }}>
        <h3>➕ Załóż ligę</h3>
        <div className="row">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="np. Sektor 12 Ultras" maxLength={40} />
          <button className="primary" disabled={name.trim().length < 3}>Załóż</button>
        </div>
      </form>
      {error && <p className="error">{error}</p>}
    </>
  )
}
