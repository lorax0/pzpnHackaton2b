import { CircleDot, Coins, Gamepad2, Monitor, QrCode, ScanFace, Timer, Tv, Users } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { adminApi } from '../../api/endpoints'
import type { AdminMatch, MatchStatus } from '../../api/types'
import { PlayerSelect } from '../../components/PlayerSelect'
import { Scoreboard } from '../../components/Scoreboard'
import { usePolling } from '../../hooks/usePolling'
import { QuestionsAdmin } from './QuestionsAdmin'
import { Button, ButtonLink, Card, CardTitle, Checkbox, Field, Input, Msg, Muted, Option, Stat } from '../../components/ui'
import { listClass } from '../../lib/ui'
import { AdminShell } from './AdminShell'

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

  if (error) return <Msg>{error}</Msg>
  if (!data) return <Muted className="text-[0.92rem]">Ładowanie…</Muted>
  const m = data.match
  const step = next[m.status]
  const live = m.status === 'FirstHalf' || m.status === 'HalfTime' || m.status === 'SecondHalf'
  const stadiumUrl = `${location.origin}/mecz/${m.id}?kod=${data.stadiumCode}`

  return (
    <AdminShell back title={`${m.home.name} – ${m.away.name}`}>
      <div className="grid items-start gap-x-6 lg:grid-cols-2">
      <div>
      <Scoreboard match={m} big />

      <section className="my-3 grid grid-cols-3 gap-2">
        <Stat value={data.cardsCount} label="kart meczowych" />
        <Stat value={data.checkedInStadium} label="na stadionie" />
        <Stat value={data.checkedInCouch} label="przed TV" />
      </section>

      <Card>
        <CardTitle icon={Timer}>Przebieg meczu</CardTitle>
        {step && <Button variant="primary" onClick={() => act(() => adminApi.setStatus(m.id, step.status))}>{step.label}</Button>}
        {m.status === 'Scheduled' && (
          <Button
            icon={Users}
            onClick={() =>
              act(async () => {
                const r = await adminApi.demoFans(m.id)
                setMsg(`Dodano kibiców demo (nowych kont: ${r.created}).`)
                return adminApi.match(m.id)
              })
            }
          >
            Dodaj kibiców demo (awatary, typy, check-in)
          </Button>
        )}
        {m.status === 'Finished' && (
          <Button
            variant="primary"
            icon={Coins}
            onClick={() =>
              act(async () => {
                const r = await adminApi.settle(m.id)
                setMsg(`Rozliczono ${r.cardsSettled} kart, rozdano ${r.pointsAwarded} pkt i ${r.prizes} nagród za podium.`)
                return adminApi.match(m.id)
              })
            }
          >
            Rozlicz mecz i przyznaj punkty
          </Button>
        )}
        {m.status === 'Settled' && <Msg ok>Mecz rozliczony. MVP: {m.mvp?.name ?? 'brak głosów'}</Msg>}
        {msg && <Muted>{msg}</Muted>}
      </Card>

      {live && <GoalForm data={data} onDone={(r) => setData(r)} onError={setMsg} />}

      </div>
      <div>
      <QuestionsAdmin matchId={m.id} canCreate={m.status !== 'Finished' && m.status !== 'Settled'} />

      {m.goals.length > 0 && m.status !== 'Settled' && (
        <Card>
          <CardTitle>Gole</CardTitle>
          <ul className={listClass}>
            {m.goals.map((g) => (
              <li key={g.id}>
                <span>{g.minute}′ {g.playerName ?? '—'}{g.ownGoal ? ' (sam.)' : ''} · {g.teamId === m.home.id ? m.home.shortName : m.away.shortName}</span>
                <Button variant="ghost" size="sm" onClick={() => act(() => adminApi.removeGoal(m.id, g.id))}>Usuń</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <CardTitle icon={QrCode}>Check-in</CardTitle>
        <div className="flex items-center gap-4">
          <div className="rounded-lg border border-line bg-white p-1 leading-none"><QRCodeSVG value={stadiumUrl} size={140} marginSize={2} /></div>
          <div>
            <p>Kod stadionowy (bilet / bramki):</p>
            <code className="font-mono text-2xl font-bold tracking-[0.12em]">{data.stadiumCode}</code>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <ButtonLink icon={Tv} to={`/tv/${m.id}`} target="_blank">Nakładka TV</ButtonLink>
          <ButtonLink icon={Monitor} to={`/telebim/${m.id}`} target="_blank">Telebim</ButtonLink>
          <ButtonLink icon={ScanFace} to="/stand" target="_blank">Stand AI</ButtonLink>
          <ButtonLink icon={Gamepad2} to="/stand/arena" target="_blank">Arena 2 graczy</ButtonLink>
        </div>
      </Card>
      </div>
      </div>
    </AdminShell>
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
    <Card>
      <CardTitle icon={CircleDot}>Dodaj gola</CardTitle>
      <div className="flex gap-1.5">
        {[m.home, m.away].map((t) => (
          <Option key={t.id} active={teamId === t.id} onClick={() => { setTeamId(t.id); setPlayerId(null) }}>
            {t.name}
          </Option>
        ))}
      </div>
      <PlayerSelect value={playerId} onChange={setPlayerId} groups={[{ label: 'Strzelec', players }]} noneLabel="— nieznany strzelec —" />
      <div className="flex items-center gap-3">
        <Field label="Minuta" className="max-w-28"><Input type="number" min={1} max={130} value={minute} onChange={(e) => setMinute(Number(e.target.value))} /></Field>
        <Checkbox className="mt-6" label="samobój" checked={ownGoal} onChange={(e) => { setOwnGoal(e.target.checked); setPlayerId(null) }} />
      </div>
      <Button variant="primary" onClick={submit}>Dodaj gola</Button>
    </Card>
  )
}
