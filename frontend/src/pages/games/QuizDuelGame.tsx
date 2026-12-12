import { useEffect, useState } from 'react'
import { quizDuelApi } from '../../api/endpoints'
import type { QuizDuel } from '../../api/types'
import { useUser } from '../../hooks/UserContext'
import { Button, Card, CardTitle, Msg, Muted, Spinner } from '../../components/ui'
import { DuelScore, GameResult, KickDots, TimerBar } from './parts'
import { cn } from '../../lib/cn'
import { GraduationCap } from 'lucide-react'

const LETTERS = ['A', 'B', 'C', 'D']

/**
 * Pojedynek wiedzy: obaj kibice dostają te same pytania o kadrę w tym samym momencie.
 * Poprawna odpowiedź = 50 pkt + do 50 za szybkość. Zegar trzyma serwer (korygujemy przesunięcie czasu).
 */
export function QuizDuelGame() {
  const { refresh } = useUser()
  const [duel, setDuel] = useState<QuizDuel | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [offset, setOffset] = useState(0) // serverNow - Date.now()
  const now = useTick(100) + offset

  const accept = (d: QuizDuel | null) => {
    if (d) setOffset(new Date(d.serverNow).getTime() - Date.now())
    setDuel(d)
  }

  useEffect(() => {
    void quizDuelApi.active().then((d) => {
      accept(d ?? null)
      setLoaded(true)
    })
  }, [])

  const live = duel?.status === 'Waiting' || duel?.status === 'Active'
  const duelId = duel?.id
  useEffect(() => {
    if (!live || !duelId) return
    const t = setInterval(() => void quizDuelApi.get(duelId).then(accept).catch(() => {}), 700)
    return () => clearInterval(t)
  }, [live, duelId])

  useEffect(() => {
    if (duel?.status === 'Finished') void refresh()
  }, [duel?.status, refresh])

  async function run(fn: () => Promise<QuizDuel>) {
    setError(null)
    setBusy(true)
    try {
      accept(await fn())
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!loaded) return <Muted className="text-[0.92rem]">Ładowanie…</Muted>

  if (!duel || duel.status === 'Cancelled') {
    return (
      <Card>
        <CardTitle icon={GraduationCap}>Pojedynek wiedzy o kadrze</CardTitle>
        <Muted>
          5 pytań o reprezentację Polski — te same dla Ciebie i rywala, w tej samej chwili. Dobra odpowiedź to 50 pkt
          plus do 50 za szybkość. Wygrana +40, remis +20, porażka +10 XP.
        </Muted>
        <Button variant="primary" onClick={() => run(quizDuelApi.queue)} disabled={busy}>Szukaj przeciwnika</Button>
        {error && <Msg>{error}</Msg>}
      </Card>
    )
  }

  if (duel.status === 'Waiting') {
    const botAt = duel.botAvailableAt ? new Date(duel.botAvailableAt).getTime() : null
    const botReady = botAt !== null && now >= botAt
    return (
      <Card className="items-center text-center">
        <Spinner />
        <strong>Szukamy kibica do pojedynku na wiedzę…</strong>
        <Button disabled={!botReady || busy} onClick={() => run(() => quizDuelApi.bot(duel.id))}>
          Zagraj z botem{!botReady && botAt ? ` (${Math.ceil((botAt - now) / 1000)} s)` : ''}
        </Button>
        <Button variant="ghost" onClick={() => run(() => quizDuelApi.cancel(duel.id))}>Anuluj</Button>
        {error && <Msg>{error}</Msg>}
      </Card>
    )
  }

  const last = duel.revealed.at(-1)
  const q = duel.question

  return (
    <Card>
      <DuelScore
        me="Ty"
        opponent={duel.opponentNick}
        score={`${duel.myScore} : ${duel.opponentScore}`}
        meExtra={<RoundDots duel={duel} mine />}
        opponentExtra={<RoundDots duel={duel} />}
      />

      {duel.status === 'Active' && q && (
        <QuestionView
          key={q.round}
          duel={duel}
          now={now}
          busy={busy}
          onAnswer={(choice) => run(() => quizDuelApi.answer(duel.id, q.round, choice))}
        />
      )}

      {duel.status === 'Active' && !q && (
        <>
          {last ? <Reveal r={last} opponent={duel.opponentNick ?? 'Rywal'} /> : <div className="py-6 text-center text-[1.5rem] font-bold">Przygotuj się!</div>}
          {duel.nextAt && (
            <p className="text-center text-muted">
              {last ? 'Następne pytanie' : 'Pierwsze pytanie'} za {Math.max(0, Math.ceil((new Date(duel.nextAt).getTime() - now) / 1000))} s…
            </p>
          )}
        </>
      )}

      {duel.status === 'Finished' && (
        <>
          <GameResult win={duel.result === 'Win'} title={duel.result === 'Win' ? 'Wygrana!' : duel.result === 'Draw' ? 'Remis' : 'Porażka'}>
            <p>{duel.myScore} : {duel.opponentScore} z {duel.opponentNick}</p>
            <p>{duel.pointsAwarded > 0 ? `+${duel.pointsAwarded} XP` : 'Dzienny limit nagradzanych pojedynków osiągnięty.'}</p>
            <Button variant="primary" onClick={() => run(quizDuelApi.queue)} disabled={busy}>Rewanż z kimś nowym</Button>
          </GameResult>
          <details className="[&_summary]:cursor-pointer [&_summary]:font-semibold">
            <summary>Pokaż odpowiedzi</summary>
            {duel.revealed.map((r) => <Reveal key={r.round} r={r} opponent={duel.opponentNick ?? 'Rywal'} compact />)}
          </details>
        </>
      )}
      {error && <Msg>{error}</Msg>}
    </Card>
  )
}

function QuestionView({ duel, now, busy, onAnswer }: { duel: QuizDuel; now: number; busy: boolean; onAnswer: (c: number) => void }) {
  const q = duel.question!
  const open = new Date(q.openAt).getTime()
  const deadline = new Date(q.deadline).getTime()
  const left = Math.max(0, deadline - now)
  const total = deadline - open
  const answered = q.myChoice !== null
  const potential = 50 + Math.round((50 * left) / total)

  return (
    <div className="flex flex-col gap-3">
      <div className="text-center font-semibold text-accent-ink">Pytanie {q.round}/{duel.totalRounds}</div>
      <TimerBar left={left} total={total}>
        {answered ? (q.opponentAnswered ? 'Obaj odpowiedzieli!' : 'Czekam na rywala…') : `${(left / 1000).toFixed(1)} s · do zdobycia ${potential} pkt`}
      </TimerBar>
      <h3 className="text-[1.05rem] leading-snug font-semibold">{q.text}</h3>
      <div className="grid gap-2">
        {q.options.map((o, i) => (
          <Button
            key={i}
            className={cn('min-h-[50px] justify-start text-left', q.myChoice === i && 'shadow-[inset_0_0_0_2px_var(--red)]', answered && q.myChoice !== i && 'opacity-55')}
            disabled={answered || busy || left <= 0}
            onClick={() => onAnswer(i)}
          >
            <Letter>{LETTERS[i]}</Letter>{o}
          </Button>
        ))}
      </div>
      {!answered && q.opponentAnswered && <Muted className="text-center">Rywal już odpowiedział!</Muted>}
    </div>
  )
}

function Reveal({ r, opponent, compact }: { r: QuizDuel['revealed'][number]; opponent: string; compact?: boolean }) {
  return (
    <div className={cn('flex flex-col gap-2', compact && 'mt-2.5 border-t border-line pt-2.5')}>
      {!compact && <div className="text-center font-semibold text-accent-ink">Pytanie {r.round}</div>}
      <p className={cn('leading-snug font-semibold', compact ? 'text-[0.92rem]' : 'text-[1.05rem]')}>{r.text}</p>
      <div className="grid gap-1.5">
        {r.options.map((o, i) => (
          <div
            key={i}
            className={cn(
              'flex items-center gap-2.5 rounded-[10px] border border-line bg-surface',
              compact ? 'px-2.5 py-1.5 text-[0.88rem]' : 'min-h-[50px] px-3 py-2.5',
              i === r.correct && 'border-ok bg-ok-soft',
              i === r.myChoice && i !== r.correct && 'border-danger bg-danger-soft',
            )}
          >
            <Letter>{LETTERS[i]}</Letter>
            <span className="flex-1">{o}</span>
            <span className="flex gap-1">
              {i === r.myChoice && <span className="rounded-full bg-brand px-2 py-0.5 text-[0.68rem] font-bold text-white">Ty</span>}
              {i === r.opponentChoice && <span className="rounded-full bg-info px-2 py-0.5 text-[0.68rem] font-bold text-white">{opponent}</span>}
            </span>
          </div>
        ))}
      </div>
      <p className="flex justify-around font-bold">
        <span className={r.myPoints > 0 ? 'text-ok' : 'text-danger'}>Ty +{r.myPoints}</span>
        <span className={r.opponentPoints > 0 ? 'text-ok' : 'text-danger'}>{opponent} +{r.opponentPoints}</span>
      </p>
    </div>
  )
}

function RoundDots({ duel, mine }: { duel: QuizDuel; mine?: boolean }) {
  return (
    <KickDots
      size="xs"
      results={Array.from({ length: duel.totalRounds }, (_, i) => {
        const r = duel.revealed[i]
        return r ? r[mine ? 'myPoints' : 'opponentPoints'] > 0 : null
      })}
    />
  )
}

function useTick(ms: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

function Letter({ children }: { children: string }) {
  return <span className="grid size-[26px] shrink-0 place-items-center rounded-[7px] bg-surface-2 text-[0.82rem] font-bold text-ink-2">{children}</span>
}
