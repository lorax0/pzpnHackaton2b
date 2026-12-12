import { Clock } from 'lucide-react'
import { useState } from 'react'
import type { Card, MatchDetails, MatchOutcome, PredictionType, SubmitPrediction } from '../../api/types'
import { PlayerSelect } from '../../components/PlayerSelect'
import { ScoreInput } from '../../components/ScoreInput'
import { basePoints, describePrediction, predictionLabel } from '../../lib/format'
import { submitPrediction } from '../../lib/offlineQueue'

interface Props {
  match: MatchDetails
  card: Card
  onCard: (card: Card) => void
}

const find = (card: Card, type: PredictionType) => card.predictions.find((p) => p.type === type)

function pts(type: PredictionType, card: Card) {
  const base = basePoints[type]
  return card.mode === 'Stadium' && card.checkedIn ? Math.round(base * 1.5) : base
}

/** Wysyła kilka typów naraz; zwraca komunikat dla użytkownika. */
async function sendAll(matchId: number, requests: SubmitPrediction[], onCard: (c: Card) => void) {
  let queued = false
  for (const r of requests) {
    const card = await submitPrediction(matchId, r)
    if (card) onCard(card)
    else queued = true
  }
  return queued ? 'Brak zasięgu — typy zapisane w telefonie, wyślemy je automatycznie.' : 'Typy zapisane.'
}

function useSubmit(match: MatchDetails, onCard: (c: Card) => void) {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  async function run(requests: SubmitPrediction[]) {
    setBusy(true)
    setMsg(null)
    try {
      setMsg({ ok: true, text: await sendAll(match.id, requests, onCard) })
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }
  return { busy, msg, run }
}

export function PreMatchForm({ match, card, onCard }: Props) {
  const winner = find(card, 'Winner')
  const exact = find(card, 'ExactScore')
  const scorer = find(card, 'FirstScorer')

  const [outcome, setOutcome] = useState<MatchOutcome | null>(winner?.outcome ?? null)
  const [home, setHome] = useState(exact?.homeGoals ?? 1)
  const [away, setAway] = useState(exact?.awayGoals ?? 0)
  const [scorerId, setScorerId] = useState<number | null>(scorer?.playerId ?? null)
  const [scorerTouched, setScorerTouched] = useState(!!scorer)
  const { busy, msg, run } = useSubmit(match, onCard)

  // Zmiana dokładnego wyniku podpowiada zwycięzcę.
  function changeScore(h: number, a: number) {
    setHome(h)
    setAway(a)
    setOutcome(h > a ? 'Home' : h < a ? 'Away' : 'Draw')
  }

  const outcomes: { v: MatchOutcome; label: string }[] = [
    { v: 'Home', label: `1 · ${match.home.shortName}` },
    { v: 'Draw', label: 'X · remis' },
    { v: 'Away', label: `2 · ${match.away.shortName}` },
  ]

  return (
    <section className="card">
      <h3>Typy przed meczem</h3>

      <div className="field">
        <label>{predictionLabel.Winner} <em>+{pts('Winner', card)}</em></label>
        <div className="segmented">
          {outcomes.map((o) => (
            <button key={o.v} type="button" className={outcome === o.v ? 'active' : ''} onClick={() => setOutcome(o.v)}>
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>{predictionLabel.ExactScore} <em>+{pts('ExactScore', card)}</em></label>
        <ScoreInput home={home} away={away} onChange={changeScore} />
      </div>

      <div className="field">
        <label>{predictionLabel.FirstScorer} <em>+{pts('FirstScorer', card)}</em></label>
        <PlayerSelect
          value={scorerId}
          onChange={(id) => { setScorerId(id); setScorerTouched(true) }}
          noneLabel={scorerTouched ? 'Nikt nie strzeli (0:0)' : '— wybierz —'}
          groups={[
            { label: match.home.name, players: match.homePlayers },
            { label: match.away.name, players: match.awayPlayers },
          ]}
        />
      </div>

      <button
        className="primary"
        disabled={busy || !outcome}
        onClick={() =>
          run([
            { type: 'Winner', outcome },
            { type: 'ExactScore', homeGoals: home, awayGoals: away },
            ...(scorerTouched ? [{ type: 'FirstScorer' as const, playerId: scorerId }] : []),
          ])
        }
      >
        {card.predictions.length ? 'Zmień typy' : 'Zapisz typy'}
      </button>
      {msg && <p className={msg.ok ? 'success' : 'error'}>{msg.text}</p>}
      <p className="muted small">Typy możesz zmieniać do pierwszego gwizdka.</p>
    </section>
  )
}

export function HalfTimeForm({ match, card, onCard }: Props) {
  const existing = find(card, 'HalfTimeScore')
  const [home, setHome] = useState(existing?.homeGoals ?? match.homeScore)
  const [away, setAway] = useState(existing?.awayGoals ?? match.awayScore)
  const { busy, msg, run } = useSubmit(match, onCard)

  return (
    <section className="card highlight">
      <h3>Przerwa: jak się skończy? <em>+{pts('HalfTimeScore', card)}</em></h3>
      <p className="muted small">Do przerwy {match.homeScore}:{match.awayScore}. Typuj wynik końcowy, zanim ruszy 2. połowa.</p>
      <ScoreInput
        home={home}
        away={away}
        minHome={match.homeScore}
        minAway={match.awayScore}
        onChange={(h, a) => { setHome(h); setAway(a) }}
      />
      <button className="primary" disabled={busy} onClick={() => run([{ type: 'HalfTimeScore', homeGoals: home, awayGoals: away }])}>
        {existing ? 'Zmień typ' : 'Typuję'}
      </button>
      {msg && <p className={msg.ok ? 'success' : 'error'}>{msg.text}</p>}
    </section>
  )
}

export function MvpForm({ match, card, onCard }: Props) {
  const existing = find(card, 'MvpVote')
  const [playerId, setPlayerId] = useState<number | null>(existing?.playerId ?? null)
  const { busy, msg, run } = useSubmit(match, onCard)

  return (
    <section className="card highlight">
      <h3>Zawodnik meczu <em>+{pts('MvpVote', card)}</em></h3>
      <p className="muted small">Głosuj na najlepszego zawodnika — punkty za sam głos są gwarantowane.</p>
      <PlayerSelect
        value={playerId}
        onChange={setPlayerId}
        groups={[
          { label: match.home.name, players: match.homePlayers },
          { label: match.away.name, players: match.awayPlayers },
        ]}
      />
      <button className="primary" disabled={busy || !playerId} onClick={() => run([{ type: 'MvpVote', playerId }])}>
        {existing ? 'Zmień głos' : 'Głosuję'}
      </button>
      {msg && <p className={msg.ok ? 'success' : 'error'}>{msg.text}</p>}
    </section>
  )
}

export function PredictionSummary({ match, card }: { match: MatchDetails; card: Card }) {
  if (card.predictions.length === 0) return null
  const settled = !!card.settledAt
  return (
    <section className="card">
      <h3>Twoja karta {settled && <span className="badge">{card.points} pkt</span>}</h3>
      <ul className="predictions">
        {card.predictions.map((p) => (
          <li key={p.id} className={p.points == null ? '' : p.points > 0 ? 'hit' : 'miss'}>
            <span>{predictionLabel[p.type]}</span>
            <strong>{describePrediction(p, match)}</strong>
            <span className="pts">{p.points == null ? <Clock size={15} className="icon" aria-hidden /> : p.points > 0 ? `+${p.points}` : '0'}</span>
          </li>
        ))}
      </ul>
      {settled && match.mvp && <p className="muted small">Zawodnik meczu wg kibiców: <strong>{match.mvp.name}</strong></p>}
    </section>
  )
}
