import { Clock } from 'lucide-react'
import { useState } from 'react'
import type { Card, MatchDetails, MatchOutcome, PredictionType, SubmitPrediction } from '../../api/types'
import { PlayerSelect } from '../../components/PlayerSelect'
import { ScoreInput } from '../../components/ScoreInput'
import { basePoints, describePrediction, predictionLabel } from '../../lib/format'
import { submitPrediction } from '../../lib/offlineQueue'
import { Button, Card as Panel, CardTitle, Msg, Muted, Option, Pill, Points } from '../../components/ui'
import { cn } from '../../lib/cn'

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
    <Panel>
      <CardTitle>Typy przed meczem</CardTitle>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-[0.82rem] text-muted">
        <label className="flex items-center gap-2 text-[0.88rem] font-semibold text-ink-2">{predictionLabel.Winner} <Points>+{pts('Winner', card)}</Points></label>
        <div className="flex gap-1.5">
          {outcomes.map((o) => (
            <Option key={o.v} type="button" active={outcome === o.v} onClick={() => setOutcome(o.v)}>
              {o.label}
            </Option>
          ))}
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-[0.82rem] text-muted">
        <label className="flex items-center gap-2 text-[0.88rem] font-semibold text-ink-2">{predictionLabel.ExactScore} <Points>+{pts('ExactScore', card)}</Points></label>
        <ScoreInput home={home} away={away} onChange={changeScore} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-[0.82rem] text-muted">
        <label className="flex items-center gap-2 text-[0.88rem] font-semibold text-ink-2">{predictionLabel.FirstScorer} <Points>+{pts('FirstScorer', card)}</Points></label>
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

      <Button variant="primary"
       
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
      </Button>
      {msg && <Msg ok={msg.ok}>{msg.text}</Msg>}
      <Muted>Typy możesz zmieniać do pierwszego gwizdka.</Muted>
    </Panel>
  )
}

export function HalfTimeForm({ match, card, onCard }: Props) {
  const existing = find(card, 'HalfTimeScore')
  const [home, setHome] = useState(existing?.homeGoals ?? match.homeScore)
  const [away, setAway] = useState(existing?.awayGoals ?? match.awayScore)
  const { busy, msg, run } = useSubmit(match, onCard)

  return (
    <Panel className="border-accent shadow-[inset_0_0_0_1px_var(--gold)]">
      <CardTitle>Przerwa: jak się skończy? <Points>+{pts('HalfTimeScore', card)}</Points></CardTitle>
      <Muted>Do przerwy {match.homeScore}:{match.awayScore}. Typuj wynik końcowy, zanim ruszy 2. połowa.</Muted>
      <ScoreInput
        home={home}
        away={away}
        minHome={match.homeScore}
        minAway={match.awayScore}
        onChange={(h, a) => { setHome(h); setAway(a) }}
      />
      <Button variant="primary" disabled={busy} onClick={() => run([{ type: 'HalfTimeScore', homeGoals: home, awayGoals: away }])}>
        {existing ? 'Zmień typ' : 'Typuję'}
      </Button>
      {msg && <Msg ok={msg.ok}>{msg.text}</Msg>}
    </Panel>
  )
}

export function MvpForm({ match, card, onCard }: Props) {
  const existing = find(card, 'MvpVote')
  const [playerId, setPlayerId] = useState<number | null>(existing?.playerId ?? null)
  const { busy, msg, run } = useSubmit(match, onCard)

  return (
    <Panel className="border-accent shadow-[inset_0_0_0_1px_var(--gold)]">
      <CardTitle>Zawodnik meczu <Points>+{pts('MvpVote', card)}</Points></CardTitle>
      <Muted>Głosuj na najlepszego zawodnika — punkty za sam głos są gwarantowane.</Muted>
      <PlayerSelect
        value={playerId}
        onChange={setPlayerId}
        groups={[
          { label: match.home.name, players: match.homePlayers },
          { label: match.away.name, players: match.awayPlayers },
        ]}
      />
      <Button variant="primary" disabled={busy || !playerId} onClick={() => run([{ type: 'MvpVote', playerId }])}>
        {existing ? 'Zmień głos' : 'Głosuję'}
      </Button>
      {msg && <Msg ok={msg.ok}>{msg.text}</Msg>}
    </Panel>
  )
}

export function PredictionSummary({ match, card }: { match: MatchDetails; card: Card }) {
  if (card.predictions.length === 0) return null
  const settled = !!card.settledAt
  return (
    <Panel>
      <CardTitle>Twoja karta {settled && <Pill tone="accent" className="text-[0.8rem]">{card.points} pkt</Pill>}</CardTitle>
      <ul>
        {card.predictions.map((p) => (
          <li key={p.id} className="grid grid-cols-[1fr_auto_52px] items-center gap-2 border-b border-line py-2.5 text-[0.9rem] last:border-b-0">
            <span className="text-[0.84rem] text-muted">{predictionLabel[p.type]}</span>
            <strong className="font-semibold">{describePrediction(p, match)}</strong>
            <span className={cn('flex justify-end font-bold tabular-nums', p.points != null && (p.points > 0 ? 'text-ok' : 'text-danger'))}>{p.points == null ? <Clock size={15} className="shrink-0" aria-hidden /> : p.points > 0 ? `+${p.points}` : '0'}</span>
          </li>
        ))}
      </ul>
      {settled && match.mvp && <Muted>Zawodnik meczu wg kibiców: <strong>{match.mvp.name}</strong></Muted>}
    </Panel>
  )
}
