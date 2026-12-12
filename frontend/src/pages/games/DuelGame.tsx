import { useEffect, useRef, useState } from 'react'
import { duelApi } from '../../api/endpoints'
import type { Duel } from '../../api/types'
import { useUser } from '../../hooks/UserContext'
import { Button, Card, CardTitle, Msg, Muted, Spinner } from '../../components/ui'
import { DuelScore, GameResult, KickDots, TimerBar } from './parts'
import { cn } from '../../lib/cn'
import { Swords } from 'lucide-react'

const ZONES = [0, 1, 2, 3, 4]
const ZONE_NAMES = ['lewe okienko', 'prawe okienko', 'środek', 'lewy dół', 'prawy dół']
const REGULATION = 3
const MOVE_SECONDS = 15

/**
 * Pojedynek PvP: w każdej rundzie jednocześnie wybierasz, gdzie strzelasz i gdzie się rzucasz.
 * Ruch rywala serwer ujawnia dopiero po rozliczeniu rundy.
 */
export function DuelGame() {
  const { refresh } = useUser()
  const [duel, setDuel] = useState<Duel | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [shot, setShot] = useState<number | null>(null)
  const [dive, setDive] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [roundStartedAt, setRoundStartedAt] = useState(() => Date.now())
  const now = useNow(250)
  const lastRound = useRef(0)

  useEffect(() => {
    void duelApi.active().then((d) => {
      setDuel(d ?? null)
      setLoaded(true)
    })
  }, [])

  // Odpytywanie, dopóki pojedynek trwa (rywal gra na swoim telefonie).
  const live = duel?.status === 'Waiting' || duel?.status === 'Active'
  const duelId = duel?.id
  useEffect(() => {
    if (!live || !duelId) return
    const t = setInterval(() => {
      void duelApi.get(duelId).then(setDuel).catch(() => {})
    }, 1000)
    return () => clearInterval(t)
  }, [live, duelId])

  // Nowa runda → czyścimy wybór i startujemy lokalny zegar.
  useEffect(() => {
    if (!duel || duel.status !== 'Active' || duel.round === lastRound.current) return
    lastRound.current = duel.round
    setShot(null)
    setDive(null)
    setRoundStartedAt(Date.now())
  }, [duel])

  useEffect(() => {
    if (duel?.status === 'Finished') void refresh()
  }, [duel?.status, refresh])

  async function run(fn: () => Promise<Duel>) {
    setError(null)
    try {
      setDuel(await fn())
    } catch (e) {
      setError((e as Error).message)
    }
  }

  if (!loaded) return <Muted className="text-[0.92rem]">Ładowanie…</Muted>

  if (!duel || duel.status === 'Cancelled') {
    return (
      <Card>
        <CardTitle icon={Swords}>Pojedynek w rzutach karnych</CardTitle>
        <Muted>
          {REGULATION} rundy: w każdej strzelasz na bramkę rywala i bronisz jego strzału. Remis = nagła śmierć.
          Wygrana +50, remis +20, porażka +10 pkt.
        </Muted>
        <Button variant="primary" onClick={() => { lastRound.current = 0; void run(duelApi.queue) }}>Szukaj przeciwnika</Button>
        {error && <Msg>{error}</Msg>}
      </Card>
    )
  }

  if (duel.status === 'Waiting') {
    const botReady = duel.botAvailableAt && now >= new Date(duel.botAvailableAt).getTime()
    return (
      <Card className="items-center text-center">
        <Spinner />
        <strong>Szukamy kibica ze stadionu albo z kanapy…</strong>
        <Button disabled={!botReady} onClick={() => run(() => duelApi.bot(duel.id))}>
          Zagraj z botem{!botReady && duel.botAvailableAt ? ` (${Math.ceil((new Date(duel.botAvailableAt).getTime() - now) / 1000)} s)` : ''}
        </Button>
        <Button variant="ghost" onClick={() => run(() => duelApi.cancel(duel.id))}>Anuluj</Button>
        {error && <Msg>{error}</Msg>}
      </Card>
    )
  }

  const last = duel.rounds.at(-1)
  const left = Math.max(0, MOVE_SECONDS * 1000 - (now - roundStartedAt))

  return (
    <Card>
      <DuelScore
        me="Ty"
        opponent={duel.opponentNick}
        score={`${duel.myScore} : ${duel.opponentScore}`}
        meExtra={<Dots rounds={duel.rounds} mine total={Math.max(REGULATION, duel.round)} />}
        opponentExtra={<Dots rounds={duel.rounds} total={Math.max(REGULATION, duel.round)} />}
      />

      {last && duel.status === 'Active' && (
        <div className="animate-reveal text-center text-[0.85rem]" key={last.number}>
          <span>Runda {last.number}: </span>
          <span className={last.iScored ? 'text-ok' : 'text-danger'}>Twój strzał {last.iScored ? 'GOL' : 'obroniony'}</span>
          {' · '}
          <span className={last.opponentScored ? 'text-danger' : 'text-ok'}>{last.opponentScored ? 'rywal trafił' : 'obroniłeś!'}</span>
        </div>
      )}

      {duel.status === 'Active' && (
        <>
          <div className="text-center font-semibold text-accent-ink">
            {duel.suddenDeath ? `Nagła śmierć · runda ${duel.round}` : `Runda ${duel.round}/${REGULATION}`}
          </div>
          <TimerBar left={left} total={MOVE_SECONDS * 1000}>
            {duel.iMoved ? `Czekam na ruch rywala…` : `${Math.ceil(left / 1000)} s na ruch`}
          </TimerBar>

          {!duel.iMoved ? (
            <>
              <GoalPicker label="Strzelasz: wybierz róg" value={shot} onChange={setShot} />
              <GoalPicker label="Bronisz: gdzie się rzucisz?" value={dive} onChange={setDive} keeper />
              <Button variant="primary" disabled={shot === null || dive === null} onClick={() => run(() => duelApi.move(duel.id, shot!, dive!))}>
                Gotowe!
              </Button>
            </>
          ) : (
            <p className="text-center text-muted">
              {shot !== null && dive !== null && (
                <>Strzelasz w: <strong>{ZONE_NAMES[shot]}</strong>, bronisz: <strong>{ZONE_NAMES[dive]}</strong><br /></>
              )}{duel.opponentMoved ? 'Rywal też zagrał — rozliczamy…' : `${duel.opponentNick} jeszcze się zastanawia…`}
            </p>
          )}
        </>
      )}

      {duel.status === 'Finished' && (
        <GameResult win={duel.result === 'Win'} title={duel.result === 'Win' ? 'Wygrana!' : duel.result === 'Draw' ? 'Remis' : 'Porażka'}>
          <p>{duel.myScore} : {duel.opponentScore} z {duel.opponentNick}</p>
          <p>{duel.pointsAwarded > 0 ? `+${duel.pointsAwarded} pkt` : 'Dzienny limit nagradzanych pojedynków osiągnięty.'}</p>
          <Button variant="primary" onClick={() => { lastRound.current = 0; void run(duelApi.queue) }}>Rewanż z kimś nowym</Button>
        </GameResult>
      )}
      {error && <Msg>{error}</Msg>}
    </Card>
  )
}

function GoalPicker({ label, value, onChange, keeper }: { label: string; value: number | null; onChange: (z: number) => void; keeper?: boolean }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-[0.82rem] text-muted">
      <label className="flex items-center gap-2 text-[0.88rem] font-semibold text-ink-2">{label}</label>
      <div className="goal-frame small">
        {ZONES.map((z) => (
          <button key={z} type="button" className={cn('zone', `z${z}`, value === z && 'selected')} onClick={() => onChange(z)} aria-label={ZONE_NAMES[z]}>
            {value === z ? (keeper ? '🧤' : '⚽') : ''}
          </button>
        ))}
      </div>
    </div>
  )
}

function Dots({ rounds, mine, total }: { rounds: Duel['rounds']; mine?: boolean; total: number }) {
  return (
    <KickDots
      size="sm"
      results={Array.from({ length: total }, (_, i) => {
        const r = rounds[i]
        return r ? (mine ? r.iScored : r.opponentScored) : null
      })}
    />
  )
}

function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}
