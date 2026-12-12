import { ArrowLeft, Monitor, ScanFace, Tv } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { adminApi } from '../../api/endpoints'
import type { AdminMatch, MatchStatus } from '../../api/types'
import { PlayerSelect } from '../../components/PlayerSelect'
import { Scoreboard } from '../../components/Scoreboard'
import { usePolling } from '../../hooks/usePolling'
import { QuestionsAdmin } from './QuestionsAdmin'

const next: Partial<Record<MatchStatus, { status: MatchStatus; label: string }>> = {
  Scheduled: { status: 'FirstHalf', label: 'Pierwszy gwizdek' },
  FirstHalf: { status: 'HalfTime', label: 'Przerwa' },
  HalfTime: { status: 'SecondHalf', label: 'Start 2. połowy' },
  SecondHalf: { status: 'Finished', label: 'Koniec meczu' },
}

export function AdminMatchPage() {
  const id = Number(useParams().id)
  const { data, setData, error } = usePolling(() => adminApi.match(id), 5000, [id])
  const [msg, setMsg] = useState<string | null>(null)

  async function act(fn: () => Promise<AdminMatch | void>, ok?: string) {
    setMsg(null)
    try {
      const res = await fn()
      if (res) setData(res)
      if (ok) setMsg(ok)
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  if (error) return <p className="error">{error}</p>
  if (!data) return <p className="muted">Ładowanie…</p>
  const m = data.match
  const step = next[m.status]
  const live = m.status === 'FirstHalf' || m.status === 'HalfTime' || m.status === 'SecondHalf'
  const stadiumUrl = `${location.origin}/mecz/${m.id}?kod=${data.stadiumCode}`

  return (
    <div className="admin">
      <Link to="/admin" className="back"><ArrowLeft size={16} className="icon" aria-hidden />Panel</Link>
      <Scoreboard match={m} big />

      <section className="stats">
        <div className="stat"><strong>{data.cardsCount}</strong><span>kart meczowych</span></div>
        <div className="stat"><strong>{data.checkedInStadium}</strong><span>na stadionie</span></div>
        <div className="stat"><strong>{data.checkedInCouch}</strong><span>przed TV</span></div>
      </section>

      <section className="card">
        <h3>Przebieg meczu</h3>
        {step && <button className="primary" onClick={() => act(() => adminApi.setStatus(m.id, step.status))}>{step.label}</button>}
        {m.status === 'Scheduled' && (
          <button
            onClick={() =>
              act(async () => {
                const r = await adminApi.demoFans(m.id)
                setMsg(`Dodano kibiców demo (nowych kont: ${r.created}).`)
                return adminApi.match(m.id)
              })
            }
          >
            Dodaj kibiców demo (awatary, typy, check-in)
          </button>
        )}
        {m.status === 'Finished' && (
          <button
            className="primary"
            onClick={() =>
              act(async () => {
                const r = await adminApi.settle(m.id)
                setMsg(`Rozliczono ${r.cardsSettled} kart, rozdano ${r.pointsAwarded} pkt i ${r.prizes} nagród za podium.`)
                return adminApi.match(m.id)
              })
            }
          >
            Rozlicz mecz i przyznaj punkty
          </button>
        )}
        {m.status === 'Settled' && <p className="success">Mecz rozliczony. MVP: {m.mvp?.name ?? 'brak głosów'}</p>}
        {msg && <p className="small">{msg}</p>}
      </section>

      {live && <GoalForm data={data} onDone={(r) => setData(r)} onError={setMsg} />}

      <QuestionsAdmin matchId={m.id} canCreate={m.status !== 'Finished' && m.status !== 'Settled'} />

      {m.goals.length > 0 && m.status !== 'Settled' && (
        <section className="card">
          <h3>Gole</h3>
          <ul className="history">
            {m.goals.map((g) => (
              <li key={g.id}>
                <span>{g.minute}′ {g.playerName ?? '—'}{g.ownGoal ? ' (sam.)' : ''} · {g.teamId === m.home.id ? m.home.shortName : m.away.shortName}</span>
                <button className="ghost small" onClick={() => act(() => adminApi.removeGoal(m.id, g.id))}>Usuń</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card codes">
        <h3>Check-in</h3>
        <div className="qr-row">
          <div className="qr"><QRCodeSVG value={stadiumUrl} size={140} marginSize={2} /></div>
          <div>
            <p>Kod stadionowy (bilet / bramki):</p>
            <code className="big-code">{data.stadiumCode}</code>
          </div>
        </div>
        <div className="row">
          <Link className="button" to={`/tv/${m.id}`} target="_blank"><Tv size={18} className="icon" aria-hidden />Nakładka TV</Link>
          <Link className="button" to={`/telebim/${m.id}`} target="_blank"><Monitor size={18} className="icon" aria-hidden />Telebim</Link>
          <Link className="button" to="/stand" target="_blank"><ScanFace size={18} className="icon" aria-hidden />Stand AI</Link>
        </div>
      </section>
    </div>
  )
}

function GoalForm({ data, onDone, onError }: { data: AdminMatch; onDone: (r: AdminMatch) => void; onError: (m: string) => void }) {
  const m = data.match
  const [teamId, setTeamId] = useState(m.home.id)
  const [playerId, setPlayerId] = useState<number | null>(null)
  const [minute, setMinute] = useState(m.status === 'SecondHalf' ? 46 : 1)
  const [ownGoal, setOwnGoal] = useState(false)

  // Przy samobóju strzelec jest z drużyny przeciwnej.
  const scorerTeamIsHome = ownGoal ? teamId !== m.home.id : teamId === m.home.id
  const players = scorerTeamIsHome ? m.homePlayers : m.awayPlayers

  async function submit() {
    try {
      onDone(await adminApi.addGoal(m.id, { teamId, playerId, minute, ownGoal }))
      setPlayerId(null)
    } catch (e) {
      onError((e as Error).message)
    }
  }

  return (
    <section className="card">
      <h3>Dodaj gola</h3>
      <div className="segmented">
        {[m.home, m.away].map((t) => (
          <button key={t.id} className={teamId === t.id ? 'active' : ''} onClick={() => { setTeamId(t.id); setPlayerId(null) }}>
            {t.name}
          </button>
        ))}
      </div>
      <PlayerSelect value={playerId} onChange={setPlayerId} groups={[{ label: 'Strzelec', players }]} noneLabel="— nieznany strzelec —" />
      <div className="row">
        <input type="number" min={1} max={130} value={minute} onChange={(e) => setMinute(Number(e.target.value))} />
        <label className="check"><input type="checkbox" checked={ownGoal} onChange={(e) => { setOwnGoal(e.target.checked); setPlayerId(null) }} /> samobój</label>
      </div>
      <button className="primary" onClick={submit}>Gol!</button>
    </section>
  )
}
