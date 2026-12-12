import { useEffect, useRef, useState } from 'react'
import { duelApi } from '../../api/endpoints'
import type { Duel } from '../../api/types'
import { useUser } from '../../hooks/UserContext'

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

  if (!loaded) return <p className="muted">Ładowanie…</p>

  if (!duel || duel.status === 'Cancelled') {
    return (
      <section className="card">
        <h3>⚔️ Pojedynek z innym kibicem</h3>
        <p className="muted small">
          {REGULATION} rundy: w każdej strzelasz na bramkę rywala i bronisz jego strzału. Remis = nagła śmierć.
          Wygrana +50, remis +20, porażka +10 pkt.
        </p>
        <button className="primary" onClick={() => { lastRound.current = 0; void run(duelApi.queue) }}>Szukaj przeciwnika</button>
        {error && <p className="error">{error}</p>}
      </section>
    )
  }

  if (duel.status === 'Waiting') {
    const botReady = duel.botAvailableAt && now >= new Date(duel.botAvailableAt).getTime()
    return (
      <section className="card duel-waiting">
        <div className="spinner">⚽</div>
        <strong>Szukamy kibica ze stadionu albo z kanapy…</strong>
        <button disabled={!botReady} onClick={() => run(() => duelApi.bot(duel.id))}>
          🤖 Zagraj z botem{!botReady && duel.botAvailableAt ? ` (${Math.ceil((new Date(duel.botAvailableAt).getTime() - now) / 1000)} s)` : ''}
        </button>
        <button className="ghost" onClick={() => run(() => duelApi.cancel(duel.id))}>Anuluj</button>
        {error && <p className="error">{error}</p>}
      </section>
    )
  }

  const last = duel.rounds.at(-1)
  const left = Math.max(0, MOVE_SECONDS * 1000 - (now - roundStartedAt))

  return (
    <section className="card duel">
      <div className="duel-score">
        <div><strong>Ty</strong><Dots rounds={duel.rounds} mine total={Math.max(REGULATION, duel.round)} /></div>
        <div className="duel-result">{duel.myScore} : {duel.opponentScore}</div>
        <div><strong>{duel.opponentNick}</strong><Dots rounds={duel.rounds} total={Math.max(REGULATION, duel.round)} /></div>
      </div>

      {last && duel.status === 'Active' && (
        <div className="duel-last" key={last.number}>
          <span>Runda {last.number}: </span>
          <span className={last.iScored ? 'success' : 'error'}>Twój strzał {last.iScored ? 'GOL' : 'obroniony'}</span>
          {' · '}
          <span className={last.opponentScored ? 'error' : 'success'}>{last.opponentScored ? 'rywal trafił' : 'obroniłeś!'}</span>
        </div>
      )}

      {duel.status === 'Active' && (
        <>
          <div className="duel-round">
            {duel.suddenDeath ? `⚡ Nagła śmierć · runda ${duel.round}` : `Runda ${duel.round}/${REGULATION}`}
          </div>
          <div className="quiz-timer">
            <div style={{ width: `${(100 * left) / (MOVE_SECONDS * 1000)}%` }} className={left < 5000 ? 'hurry' : ''} />
            <span>{duel.iMoved ? `Czekam na ruch rywala…` : `${Math.ceil(left / 1000)} s na ruch`}</span>
          </div>

          {!duel.iMoved ? (
            <>
              <GoalPicker label="⚽ Strzelasz — wybierz róg" value={shot} onChange={setShot} />
              <GoalPicker label="🧤 Bronisz — gdzie się rzucisz?" value={dive} onChange={setDive} keeper />
              <button className="primary" disabled={shot === null || dive === null} onClick={() => run(() => duelApi.move(duel.id, shot!, dive!))}>
                Gotowe!
              </button>
            </>
          ) : (
            <p className="muted center-text">
              {shot !== null && dive !== null && (
                <>Strzelasz w: <strong>{ZONE_NAMES[shot]}</strong>, bronisz: <strong>{ZONE_NAMES[dive]}</strong><br /></>
              )}{duel.opponentMoved ? 'Rywal też zagrał — rozliczamy…' : `${duel.opponentNick} jeszcze się zastanawia…`}
            </p>
          )}
        </>
      )}

      {duel.status === 'Finished' && (
        <div className={`quiz-result ${duel.result === 'Win' ? 'win' : ''}`}>
          <div className="big">
            {duel.result === 'Win' ? '🏆 Wygrana!' : duel.result === 'Draw' ? '🤝 Remis' : '😤 Porażka'}
          </div>
          <p>{duel.myScore} : {duel.opponentScore} z {duel.opponentNick}</p>
          <p>{duel.pointsAwarded > 0 ? `+${duel.pointsAwarded} pkt` : 'Dzienny limit nagradzanych pojedynków osiągnięty.'}</p>
          <button className="primary" onClick={() => { lastRound.current = 0; void run(duelApi.queue) }}>Rewanż z kimś nowym</button>
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  )
}

function GoalPicker({ label, value, onChange, keeper }: { label: string; value: number | null; onChange: (z: number) => void; keeper?: boolean }) {
  return (
    <div className="field">
      <label>{label}</label>
      <div className="goal-frame small">
        {ZONES.map((z) => (
          <button key={z} type="button" className={`zone z${z}${value === z ? ' selected' : ''}`} onClick={() => onChange(z)} aria-label={ZONE_NAMES[z]}>
            {value === z ? (keeper ? '🧤' : '⚽') : ''}
          </button>
        ))}
      </div>
    </div>
  )
}

function Dots({ rounds, mine, total }: { rounds: Duel['rounds']; mine?: boolean; total: number }) {
  return (
    <div className="kicks small">
      {Array.from({ length: total }, (_, i) => {
        const r = rounds[i]
        const scored = r ? (mine ? r.iScored : r.opponentScored) : null
        return <span key={i} className={scored == null ? '' : scored ? 'goal' : 'saved'}>{scored == null ? '' : scored ? '⚽' : '✗'}</span>
      })}
    </div>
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
