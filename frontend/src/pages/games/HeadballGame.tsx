import { ArrowLeft, ArrowRight, ArrowUp, CircleDot, RotateCw, Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { headballApi } from '../../api/endpoints'
import type { HeadballResult } from '../../api/types'
import { usePolling } from '../../hooks/usePolling'
import { useUser } from '../../hooks/UserContext'
import { createSfx, H, HeadballGame as Engine, W, type Difficulty, type Input } from '../../lib/headball'
import { Button, Card, CardTitle, Msg, Muted, Option } from '../../components/ui'
import { cn } from '../../lib/cn'

const levels: Record<Difficulty, { label: string; win: number }> = {
  Easy: { label: 'Łatwy', win: 15 },
  Normal: { label: 'Średni', win: 30 },
  Hard: { label: 'Trudny', win: 50 },
}

type Phase = 'menu' | 'playing' | 'saving' | 'result'

/** „Główki” — mecz 1 na 1 z botem; Twoja głowa to pikselowy portret. */
export function HeadballGame() {
  const { user, refresh } = useUser()
  const { data: summary, reload } = usePolling(() => headballApi.summary(), 0, [])
  const [difficulty, setDifficulty] = useState<Difficulty>('Normal')
  const [phase, setPhase] = useState<Phase>('menu')
  const [result, setResult] = useState<(HeadballResult & { my: number; bot: number }) | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [match, setMatch] = useState<{ id: number; duration: number } | null>(null)

  async function start() {
    setError(null)
    try {
      const m = await headballApi.start(difficulty)
      setMatch({ id: m.matchId, duration: m.durationSeconds })
      setPhase('playing')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function finished(my: number, bot: number) {
    if (!match) return
    setPhase('saving')
    try {
      const r = await headballApi.finish(match.id, my, bot)
      setResult({ ...r, my, bot })
      void refresh()
      void reload()
    } catch (e) {
      setError((e as Error).message)
    }
    setPhase('result')
  }

  if (phase === 'playing' && match)
    return <Pitch difficulty={difficulty} duration={match.duration} photoUrl={user?.photoUrl ?? null} onEnd={finished} />

  return (
    <Card>
      <CardTitle icon={CircleDot}>Główki</CardTitle>
      <Muted>
        Mecz 1 na 1 przez 60 sekund. Twoja głowa to pikselowy portret — główkuj, skacz i strzelaj do bramki po prawej.
      </Muted>

      {phase === 'saving' && <Muted className="text-[0.92rem]">Zapisuję wynik…</Muted>}
      {phase === 'result' && result && (
        <div className={cn('flex flex-col items-center gap-0.5 rounded-xl bg-surface-2 p-3', result.result === 'Win' && 'shadow-[inset_0_0_0_2px_var(--color-ok)]', result.result === 'Loss' && 'shadow-[inset_0_0_0_2px_var(--red)]')}>
          <strong className="font-semibold">{result.result === 'Win' ? 'Wygrana!' : result.result === 'Draw' ? 'Remis' : 'Porażka'}</strong>
          <span className="text-[2.2rem] font-bold tabular-nums">{result.my} : {result.bot}</span>
          <span>{result.points > 0 ? `+${result.points} XP` : 'Dzienny limit punktów wyczerpany — graj dla chwały!'}</span>
        </div>
      )}

      <div className="flex gap-1.5">
        {(Object.keys(levels) as Difficulty[]).map((d) => (
          <Option key={d} active={d === difficulty} onClick={() => setDifficulty(d)}>
            {levels[d].label}
          </Option>
        ))}
      </div>
      <Muted>Wygrana: +{levels[difficulty].win} · remis: +10 · porażka: +5 XP</Muted>
      <Button variant="primary" onClick={start}>{phase === 'result' ? 'Rewanż' : 'Graj'}</Button>
      {!user?.photoUrl && <Muted>Zrób pikselowy portret w „Mój awatar”, a zagrasz własną głową.</Muted>}
      {summary && (
        <Muted>
          Dziś: {summary.todayPoints}/{summary.dailyCap} XP · bilans: {summary.wins}W {summary.draws}R {summary.losses}P
        </Muted>
      )}
      <Muted>Sterowanie: ← → ruch, ↑ skok, spacja strzał (na telefonie przyciski pod boiskiem).</Muted>
      {error && <Msg>{error}</Msg>}
    </Card>
  )
}

function Pitch({ difficulty, duration, photoUrl, onEnd }: { difficulty: Difficulty; duration: number; photoUrl: string | null; onEnd: (my: number, bot: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const input = useRef<Input>({ left: false, right: false, jump: false, kick: false })
  const onEndRef = useRef(onEnd)
  useEffect(() => {
    onEndRef.current = onEnd
  }, [onEnd])

  useEffect(() => {
    const c = canvas.current
    if (!c) return
    const ctx = c.getContext('2d')!
    const sfx = createSfx()
    let face: HTMLImageElement | null = null
    if (photoUrl) {
      const img = new Image()
      img.onload = () => (face = img)
      img.src = photoUrl
    }
    const game = new Engine(difficulty, duration, {
      onSound: (k) => sfx.play(k),
      onEnd: (my, bot) => onEndRef.current(my, bot),
    })

    const keys: Record<string, keyof Input> = {
      ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
      ArrowUp: 'jump', KeyW: 'jump', Space: 'kick', KeyK: 'kick',
    }
    const down = (e: KeyboardEvent) => {
      const k = keys[e.code]
      if (k) {
        input.current[k] = true
        e.preventDefault()
      }
    }
    const up = (e: KeyboardEvent) => {
      const k = keys[e.code]
      if (k) input.current[k] = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)

    let raf = 0
    let last = performance.now()
    const start = last
    const frame = (now: number) => {
      game.update((now - last) / 1000, input.current)
      last = now
      game.render(ctx, { me: face }, (now - start) / 1000)
      if (!game.finished) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      sfx.close()
    }
  }, [difficulty, duration, photoUrl])

  const hold = (k: keyof Input) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      input.current[k] = true
    },
    onPointerUp: () => (input.current[k] = false),
    onPointerCancel: () => (input.current[k] = false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  })

  return (
    <div className="headball flex touch-none flex-col gap-2.5 select-none">
      <canvas ref={canvas} width={W} height={H} className="aspect-video w-full rounded-xl bg-black" />
      <p className="headball-rotate flex items-center justify-center gap-1.5 text-[0.84rem] text-muted [@media(hover:hover)]:hidden"><RotateCw size={14} aria-hidden />Obróć telefon poziomo — boisko będzie na cały ekran.</p>
      <div className="headball-pad flex justify-between gap-4">
        <div className="flex gap-2.5">
          <Button className="size-[68px] shrink-0 touch-none rounded-full p-0 active:bg-brand active:text-white" {...hold('left')} aria-label="W lewo"><ArrowLeft size={26} className="shrink-0" aria-hidden /></Button>
          <Button className="size-[68px] shrink-0 touch-none rounded-full p-0 active:bg-brand active:text-white" {...hold('right')} aria-label="W prawo"><ArrowRight size={26} className="shrink-0" aria-hidden /></Button>
        </div>
        <div className="flex gap-2.5">
          <Button className="size-[68px] shrink-0 touch-none rounded-full p-0 active:bg-brand active:text-white" {...hold('jump')} aria-label="Skok"><ArrowUp size={26} className="shrink-0" aria-hidden /></Button>
          <Button variant="primary" className="size-[68px] shrink-0 touch-none rounded-full p-0 active:bg-brand active:text-white" {...hold('kick')} aria-label="Strzał"><Zap size={26} aria-hidden /></Button>
        </div>
      </div>
    </div>
  )
}
