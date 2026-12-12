import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { leaderboardApi, leaguesApi } from '../api/endpoints'
import type { LeaderboardMode } from '../api/types'
import { LeaderboardTable, ModeTabs } from '../components/LeaderboardTable'
import { usePolling } from '../hooks/usePolling'
import { Button, CardTitle, IconTile, Input, Msg, Muted, TabBar, TabButton } from '../components/ui'
import { cn } from '../lib/cn'
import { cardClass, linkCardClass } from '../lib/ui'
import { ChevronRight, KeyRound, Plus, Users } from 'lucide-react'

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
      <TabBar>
        <TabButton active={view === 'season'} onClick={() => setView('season')}>Ranking sezonu</TabButton>
        <TabButton active={view === 'leagues'} onClick={() => setView('leagues')}>Ligi prywatne</TabButton>
      </TabBar>
      {view === 'season' ? <SeasonRanking /> : <Leagues />}
    </>
  )
}

function SeasonRanking() {
  const [mode, setMode] = useState<LeaderboardMode>('All')
  const { data } = usePolling(() => leaderboardApi.season(mode, 50), 30000, [mode])

  return (
    <>
            <ModeTabs mode={mode} onChange={setMode} />
      <Muted className="mb-2.5">{descriptions[mode]}</Muted>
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
      <Muted className="mb-2">Rywalizuj w zamkniętej grupie: znajomi z sektora, z pracy albo z kanapy. Każda liga ma własny ranking.</Muted>

      {leagues == null ? (
        <Muted className="text-[0.92rem]">Ładowanie…</Muted>
      ) : leagues.length === 0 ? (
        <Muted className="text-[0.92rem]">Nie należysz jeszcze do żadnej ligi.</Muted>
      ) : (
        <div className="mb-3 flex flex-col gap-2">
          {leagues.map((l) => (
            <Link key={l.id} to={`/liga/${l.id}`} className={cn(linkCardClass, 'my-0')}>
              <IconTile icon={Users} tone="info" />
              <div className="flex flex-1 flex-col">
              <strong className="font-semibold">{l.name}</strong>
              <span className="inline-flex items-center gap-1 text-[0.84rem] text-muted">
                {l.memberCount} · {l.isOwner ? 'Twoja liga' : `założyciel: ${l.ownerNick}`}
              </span>
              </div>
              <ChevronRight size={18} className="text-muted" aria-hidden />
            </Link>
          ))}
        </div>
      )}

      <form className={cardClass} onSubmit={(e) => { e.preventDefault(); void run(() => leaguesApi.join(code)) }}>
        <CardTitle icon={KeyRound}>Dołącz kodem</CardTitle>
        <div className="flex gap-2">
          <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="np. AT8RC5" maxLength={6} className="font-mono tracking-[0.2em] uppercase" />
          <Button type="submit" className="w-28 shrink-0" variant="primary" disabled={code.trim().length !== 6}>Dołącz</Button>
        </div>
      </form>

      <form className={cardClass} onSubmit={(e) => { e.preventDefault(); void run(() => leaguesApi.create(name)) }}>
        <CardTitle icon={Plus}>Załóż ligę</CardTitle>
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="np. Sektor 12 Ultras" maxLength={40} />
          <Button type="submit" className="w-28 shrink-0" variant="primary" disabled={name.trim().length < 3}>Załóż</Button>
        </div>
      </form>
      {error && <Msg>{error}</Msg>}
    </>
  )
}
