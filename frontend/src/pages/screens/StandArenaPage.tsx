import { ArrowLeft, ArrowRight, ArrowUp, Gamepad2, RotateCcw, UserPlus, Users, X, Zap } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { standArenaApi } from '../../api/endpoints'
import type { StandArena, StandArenaPlayer } from '../../api/types'
import { AvatarFigure } from '../../components/AvatarFigure'
import { useBranding } from '../../hooks/useBranding'
import { cn } from '../../lib/cn'
import { createSfx, H, HeadballGame as Engine, W, type AvatarLook, type Input, type PlayerLook } from '../../lib/headball'
import { AdminGate } from '../admin/AdminPage'

const STAND_NAME = 'Stand Orange AI · Brama 3'
const SIDE = [
  { label: 'Gracz 1', side: 'lewa strona', color: '#dc143c', keys: 'A D · W skok · S / spacja strzał', pad: 'pad 1' },
  { label: 'Gracz 2', side: 'prawa strona', color: '#1f6feb', keys: '← → · ↑ skok · ↓ / Enter strzał', pad: 'pad 2' },
] as const

type Slot = { kind: 'player'; player: StandArenaPlayer } | { kind: 'guest' } | null
type Phase = 'lobby' | 'playing' | 'saving' | 'result'

/** Arena na ekranie standu AI: dwóch kibiców gra w Główki swoimi wygenerowanymi sylwetkami na jednym urządzeniu. */
export function StandArenaPage() {
  return (
    <AdminGate>
      <Arena />
    </AdminGate>
  )
}

function Arena() {
  const { branding } = useBranding()
  const [arena, setArena] = useState<StandArena | null>(null)
  const [guests, setGuests] = useState<[boolean, boolean]>([false, false])
  const [phase, setPhase] = useState<Phase>('lobby')
  const [score, setScore] = useState<[number, number] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const fresh = useCallback(async () => {
    setError(null)
    setGuests([false, false])
    setScore(null)
    setPhase('lobby')
    setArena(await standArenaApi.create(STAND_NAME))
  }, [])

  useEffect(() => {
    let cancelled = false
    standArenaApi.create(STAND_NAME).then((a) => !cancelled && setArena(a), (e) => !cancelled && setError((e as Error).message))
    return () => {
      cancelled = true
    }
  }, [])

  // Lobby: telefony dołączają kodem — odświeżamy, a wygasłe lobby zastępujemy nowym.
  const code = arena?.code
  useEffect(() => {
    if (phase !== 'lobby' || !code) return
    const t = setInterval(async () => {
      try {
        const a = await standArenaApi.get(code)
        setArena(a.state === 'Expired' ? await standArenaApi.create(STAND_NAME) : a)
      } catch {
        /* chwilowy brak sieci — spróbujemy za chwilę */
      }
    }, 1500)
    return () => clearInterval(t)
  }, [phase, code])

  // Po wyniku stand sam wraca do nowego lobby, jeśli nikt nie kliknie rewanżu.
  useEffect(() => {
    if (phase !== 'result') return
    const t = setTimeout(() => void fresh(), 60_000)
    return () => clearTimeout(t)
  }, [phase, fresh])

  const slots: [Slot, Slot] = useMemo(() => {
    const at = (n: 1 | 2): Slot => {
      const p = arena?.players.find((x) => x.slot === n)
      return p ? { kind: 'player', player: p } : guests[n - 1] ? { kind: 'guest' } : null
    }
    return [at(1), at(2)]
  }, [arena, guests])

  const hasPlayers = (arena?.players.length ?? 0) > 0
  const ready = slots[0] !== null && slots[1] !== null

  async function start() {
    if (!arena || !ready) return
    setError(null)
    try {
      // Mecz samych gości liczy się tylko na standzie — bez zapisu na serwerze.
      if (hasPlayers) setArena(await standArenaApi.start(arena.code))
      setPhase('playing')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function finished(s1: number, s2: number) {
    setScore([s1, s2])
    if (!arena || !hasPlayers) return setPhase('result')
    setPhase('saving')
    try {
      setArena(await standArenaApi.finish(arena.code, s1, s2))
    } catch (e) {
      setError((e as Error).message)
    }
    setPhase('result')
  }

  async function rematch() {
    if (!arena) return
    setError(null)
    try {
      if (hasPlayers) setArena(await standArenaApi.rematch(arena.code))
      setScore(null)
      setPhase('lobby')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function removePlayer(slot: 1 | 2) {
    if (!arena) return
    if (slots[slot - 1]?.kind === 'guest') return setGuests((g) => (slot === 1 ? [false, g[1]] : [g[0], false]))
    setArena(await standArenaApi.removePlayer(arena.code, slot))
  }

  if (!arena) return <div className="grid min-h-dvh place-items-center bg-[#05070b] text-[#ff8a7a]">{error}</div>

  return (
    <div className="flex min-h-dvh flex-col bg-[#05070b] bg-[radial-gradient(ellipse_at_top,rgba(255,121,0,0.12),transparent_60%)] text-[#f1f3f7]">
      {phase !== 'playing' && (
        <header className="flex items-center gap-2.5 px-6 pt-5 text-[1.05rem] text-[#9aa3b5]">
          <span className="bg-[#ff7900] px-2 py-0.5 font-black text-black">orange</span>
          AI Stand · Arena 1 na 1 · {branding.appName}
          <a href="/stand" className="ml-auto text-[0.9rem] text-[#9aa3b5] underline-offset-4 hover:underline">Skan sylwetki →</a>
        </header>
      )}

      {phase === 'lobby' && (
        <Lobby arena={arena} slots={slots} ready={ready} error={error} onStart={start} onRemove={removePlayer}
          onGuest={(slot) => setGuests((g) => (slot === 1 ? [true, g[1]] : [g[0], true]))} />
      )}
      {phase === 'playing' && <ArenaPitch slots={slots} duration={arena.durationSeconds} onEnd={finished} />}
      {phase === 'saving' && <p className="m-auto text-[1.4rem] text-[#9aa3b5]">Zapisuję wynik…</p>}
      {phase === 'result' && score && (
        <Result arena={arena} slots={slots} score={score} error={error} onRematch={rematch} onNew={() => void fresh()} />
      )}
    </div>
  )
}

// ---------- lobby ----------

function Lobby({ arena, slots, ready, error, onStart, onRemove, onGuest }: {
  arena: StandArena; slots: [Slot, Slot]; ready: boolean; error: string | null
  onStart: () => void; onRemove: (slot: 1 | 2) => void; onGuest: (slot: 1 | 2) => void
}) {
  const url = `${location.origin}/arena/${arena.code}`
  return (
    <main className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col items-center gap-6 px-6 pt-4 pb-8">
      <div className="text-center">
        <h1 className="text-[2.5rem] font-extrabold tracking-tight">Główki na standzie — zagrajcie we dwóch</h1>
        <p className="mt-1 text-[1.25rem] text-[#cfd6e0]">Każdy gra swoją wygenerowaną sylwetką. Zeskanuj kod w aplikacji i stań przy swojej połowie ekranu.</p>
      </div>
      <div className="grid w-full flex-1 grid-cols-[1fr_auto_1fr] items-stretch gap-6">
        <SlotCard n={1} slot={slots[0]} onRemove={() => onRemove(1)} onGuest={() => onGuest(1)} />
        <div className="flex flex-col items-center justify-center gap-3">
          <div className="rounded-2xl bg-white p-3 leading-none"><QRCodeSVG value={url} size={230} marginSize={2} /></div>
          <div className="font-mono text-[2.2rem] font-bold tracking-[0.2em]">{arena.code}</div>
          <p className="max-w-[300px] text-center text-[1rem] text-[#9aa3b5]">Aplikacja Karta Kibica albo aparat telefonu → dołączysz jako pierwszy wolny gracz</p>
          <button
            type="button"
            disabled={!ready}
            onClick={onStart}
            className="mt-2 w-full cursor-pointer rounded-2xl bg-[#ff7900] px-8 py-4 text-[1.4rem] font-extrabold text-black transition disabled:cursor-default disabled:bg-white/10 disabled:text-white/40"
          >
            {ready ? `Start meczu (${arena.durationSeconds} s)` : 'Czekam na 2 graczy'}
          </button>
          {error && <p className="text-center text-[#ff8a7a]">{error}</p>}
        </div>
        <SlotCard n={2} slot={slots[1]} onRemove={() => onRemove(2)} onGuest={() => onGuest(2)} />
      </div>
      <p className="flex items-center gap-2 text-[0.95rem] text-[#9aa3b5]">
        <Gamepad2 size={18} aria-hidden /> Sterowanie: przyciski dotykowe na swojej połowie ekranu, klawiatura albo pady podłączone do standu.
      </p>
    </main>
  )
}

function SlotCard({ n, slot, onRemove, onGuest }: { n: 1 | 2; slot: Slot; onRemove: () => void; onGuest: () => void }) {
  const s = SIDE[n - 1]
  const look = lookOf(slot, n)
  return (
    <section
      className="relative flex flex-col items-center gap-3 rounded-3xl border-2 bg-white/[0.04] p-5 text-center"
      style={{ borderColor: slot ? s.color : 'rgba(255,255,255,0.12)', borderStyle: slot ? 'solid' : 'dashed' }}
    >
      <div className="flex items-center gap-2 text-[1.05rem] font-bold" style={{ color: s.color }}>
        {s.label} <span className="font-medium text-[#9aa3b5]">· {s.side}</span>
      </div>
      {slot && look ? (
        <>
          <button type="button" onClick={onRemove} aria-label="Zwolnij miejsce"
            className="absolute top-4 right-4 grid size-9 cursor-pointer place-items-center rounded-full bg-white/10 text-white/70 hover:bg-white/20">
            <X size={18} aria-hidden />
          </button>
          <div>
            <AvatarFigure avatar={look.avatar} photoUrl={slot.kind === 'player' ? slot.player.photoUrl : null} size={150} celebrate />
          </div>
          <strong className="text-[1.6rem]">{look.name}</strong>
          <span className="text-[0.95rem] text-[#9aa3b5]">
            {slot.kind === 'guest' ? 'gość — gra bez punktów' : slot.player.avatar ? 'sylwetka ze skanu na standzie' : 'domyślna sylwetka — zeskanuj się, by grać swoją'}
          </span>
        </>
      ) : (
        <>
          <div className="grid flex-1 place-items-center text-white/25"><Users size={120} strokeWidth={1.2} aria-hidden /></div>
          <strong className="text-[1.3rem] text-[#cfd6e0]">Zeskanuj kod QR</strong>
          <button type="button" onClick={onGuest}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-[0.95rem] font-semibold hover:bg-white/15">
            <UserPlus size={18} aria-hidden /> Zagraj jako gość
          </button>
        </>
      )}
      <div className="mt-auto text-[0.85rem] text-[#7d8798]">{s.keys} · {s.pad}</div>
    </section>
  )
}

// ---------- mecz ----------

const GUEST: [AvatarLook, AvatarLook] = [
  { build: 'regular', skinTone: '#e8b98f', hairColor: '#4a2f1b', jerseyName: 'GOŚĆ', jerseyNumber: 7, awayKit: false, scarf: true, facePaint: true, cap: false },
  { build: 'broad', skinTone: '#a0663f', hairColor: '#1c1c1c', jerseyName: 'GOŚĆ', jerseyNumber: 9, awayKit: true, scarf: false, facePaint: false, cap: true },
]

function lookOf(slot: Slot, n: 1 | 2): { name: string; avatar: AvatarLook } | null {
  if (!slot) return null
  if (slot.kind === 'guest') return { name: `Gość ${n}`, avatar: GUEST[n - 1] }
  const p = slot.player
  return {
    name: p.nick,
    avatar: p.avatar ?? { ...GUEST[n - 1], jerseyName: p.nick.replace(/[^\p{L}]/gu, '').slice(0, 12).toUpperCase() || 'KIBIC', jerseyNumber: 12 },
  }
}

const EMPTY: Input = { left: false, right: false, jump: false, kick: false }
const KEYS: Record<string, [0 | 1, keyof Input]> = {
  KeyA: [0, 'left'], KeyD: [0, 'right'], KeyW: [0, 'jump'], KeyS: [0, 'kick'], Space: [0, 'kick'],
  ArrowLeft: [1, 'left'], ArrowRight: [1, 'right'], ArrowUp: [1, 'jump'], ArrowDown: [1, 'kick'], Enter: [1, 'kick'], NumpadEnter: [1, 'kick'],
}

/** Pad: lewa gałka / krzyżak — ruch, A albo krzyżak w górę — skok, B / X / spust — strzał. */
function padInput(pad: Gamepad | null): Input {
  if (!pad) return EMPTY
  const b = (i: number) => !!pad.buttons[i]?.pressed
  const ax = pad.axes[0] ?? 0
  return { left: ax < -0.4 || b(14), right: ax > 0.4 || b(15), jump: b(0) || b(12), kick: b(1) || b(2) || b(7) || b(5) }
}

const or = (...xs: Input[]): Input => ({
  left: xs.some((x) => x.left), right: xs.some((x) => x.right), jump: xs.some((x) => x.jump), kick: xs.some((x) => x.kick),
})

function ArenaPitch({ slots, duration, onEnd }: { slots: [Slot, Slot]; duration: number; onEnd: (s1: number, s2: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const keyboard = useRef<[Input, Input]>([{ ...EMPTY }, { ...EMPTY }])
  const touch = useRef<[Input, Input]>([{ ...EMPTY }, { ...EMPTY }])
  const onEndRef = useRef(onEnd)
  useEffect(() => {
    onEndRef.current = onEnd
  }, [onEnd])

  useEffect(() => {
    const c = canvas.current
    if (!c) return
    const ctx = c.getContext('2d')!
    const sfx = createSfx()
    const looks = ([1, 2] as const).map((n) => {
      const l = lookOf(slots[n - 1], n)!
      const look: PlayerLook = { name: l.name, avatar: l.avatar, face: null, color: SIDE[n - 1].color }
      const slot = slots[n - 1]
      if (slot?.kind === 'player' && slot.player.photoUrl) {
        const img = new Image()
        img.onload = () => (look.face = img)
        img.src = slot.player.photoUrl
      }
      return look
    }) as [PlayerLook, PlayerLook]

    const game = new Engine('Normal', duration, {
      onSound: (k) => sfx.play(k),
      onEnd: (a, b) => onEndRef.current(a, b),
    }, { versus: true, names: [looks[0].name, looks[1].name] })

    const key = (down: boolean) => (e: KeyboardEvent) => {
      const k = KEYS[e.code]
      if (!k) return
      keyboard.current[k[0]][k[1]] = down
      e.preventDefault()
    }
    const kd = key(true), ku = key(false)
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)

    const scale = 2
    c.width = W * scale
    c.height = H * scale
    let raf = 0
    let last = performance.now()
    const start = last
    const frame = (now: number) => {
      const pads = navigator.getGamepads?.() ?? []
      const in1 = or(keyboard.current[0], touch.current[0], padInput(pads[0] ?? null))
      const in2 = or(keyboard.current[1], touch.current[1], padInput(pads[1] ?? null))
      game.update((now - last) / 1000, in1, in2)
      last = now
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      game.render(ctx, { me: null }, (now - start) / 1000, looks)
      if (!game.finished) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      sfx.close()
    }
  }, [slots, duration])

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center bg-black select-none">
      <canvas ref={canvas} className="aspect-video max-h-[calc(100dvh-150px)] w-full max-w-[calc((100dvh-150px)*16/9)] bg-black" />
      <div className="flex w-full justify-between gap-6 px-6 py-4">
        <TouchPad side={0} input={touch} />
        <TouchPad side={1} input={touch} />
      </div>
    </div>
  )
}

/** Przyciski dotykowe jednego gracza — każdy palec osobno (pointer capture), więc dwie osoby grają naraz. */
function TouchPad({ side, input }: { side: 0 | 1; input: React.RefObject<[Input, Input]> }) {
  const color = SIDE[side].color
  const hold = (k: keyof Input) => ({
    onPointerDown: (e: ReactPointerEvent) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      input.current[side][k] = true
    },
    onPointerUp: () => (input.current[side][k] = false),
    onPointerCancel: () => (input.current[side][k] = false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  })
  const btn = 'grid size-[84px] touch-none place-items-center rounded-full bg-white/10 text-white active:bg-white/30'
  const move = (
    <div className="flex gap-3">
      <button type="button" className={btn} {...hold('left')} aria-label="W lewo"><ArrowLeft size={34} aria-hidden /></button>
      <button type="button" className={btn} {...hold('right')} aria-label="W prawo"><ArrowRight size={34} aria-hidden /></button>
    </div>
  )
  const act = (
    <div className="flex gap-3">
      <button type="button" className={btn} {...hold('jump')} aria-label="Skok"><ArrowUp size={34} aria-hidden /></button>
      <button type="button" className={cn(btn, 'text-white')} style={{ background: color }} {...hold('kick')} aria-label="Strzał"><Zap size={34} aria-hidden /></button>
    </div>
  )
  return (
    <div className="flex items-center gap-6 rounded-[28px] p-3" style={{ boxShadow: `inset 0 0 0 2px ${color}55` }}>
      <span className="w-16 text-center text-[0.8rem] font-bold" style={{ color }}>{SIDE[side].label}</span>
      {move}
      {act}
    </div>
  )
}

// ---------- wynik ----------

function Result({ arena, slots, score, error, onRematch, onNew }: {
  arena: StandArena; slots: [Slot, Slot]; score: [number, number]; error: string | null; onRematch: () => void; onNew: () => void
}) {
  const [s1, s2] = score
  const winner = s1 > s2 ? 1 : s2 > s1 ? 2 : 0
  const looks = [lookOf(slots[0], 1)!, lookOf(slots[1], 2)!]
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col items-center justify-center gap-6 px-6 pb-10">
      <h1 className="text-center text-[3rem] font-black tracking-tight">
        {winner ? <>Wygrywa <span style={{ color: SIDE[winner - 1].color }}>{looks[winner - 1].name}</span>!</> : 'Remis!'}
      </h1>
      <div className="grid w-full grid-cols-[1fr_auto_1fr] items-end gap-8">
        {([1, 2] as const).map((n) => {
          const slot = slots[n - 1]
          const pts = slot?.kind === 'player' ? arena.players.find((p) => p.slot === n)?.points ?? 0 : null
          const fig = (
            <div key={n} className="flex flex-col items-center gap-2 text-center" style={{ order: n === 1 ? 0 : 2 }}>
              <AvatarFigure avatar={looks[n - 1].avatar} photoUrl={slot?.kind === 'player' ? slot.player.photoUrl : null}
                size={winner === n ? 210 : 160} celebrate={winner === n || winner === 0} />
              <strong className="text-[1.5rem]" style={{ color: SIDE[n - 1].color }}>{looks[n - 1].name}</strong>
              <span className="text-[1.15rem] font-bold text-accent">
                {pts === null ? 'gość — bez punktów' : pts > 0 ? `+${pts} XP` : 'dzienny limit nagród areny'}
              </span>
            </div>
          )
          return fig
        })}
        <div className="order-1 pb-24 text-center text-[5rem] leading-none font-black tabular-nums">{s1} : {s2}</div>
      </div>
      {error && <p className="text-[#ff8a7a]">{error}</p>}
      <div className="flex gap-4">
        <button type="button" onClick={onRematch} className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-[#ff7900] px-8 py-4 text-[1.3rem] font-extrabold text-black">
          <RotateCcw size={22} aria-hidden /> Rewanż
        </button>
        <button type="button" onClick={onNew} className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-white/10 px-8 py-4 text-[1.3rem] font-bold">
          <Users size={22} aria-hidden /> Nowi gracze
        </button>
      </div>
      <p className="text-[#9aa3b5]">Punkty są już w aplikacji graczy · maks. 3 nagradzane mecze areny dziennie</p>
    </main>
  )
}
