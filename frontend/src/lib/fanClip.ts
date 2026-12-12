import { getBranding } from './branding'
/**
 * Akcja „12. Zawodnik”: 10-sekundowy pionowy klip (9:16) z cieszynką kibica.
 * Wszystko renderowane w przeglądarce (canvas + MediaRecorder): serwer nic nie liczy,
 * a gotowy plik od razu nadaje się do udostępnienia na TikTok / Reels.
 */

export const CLIP_W = 720
export const CLIP_H = 1280
export const CLIP_SECONDS = 10

export interface ClipData {
  nick: string
  jerseyName: string
  jerseyNumber: number
  awayKit: boolean
  scarf: boolean
  skinTone: string
  hairColor: string
  portrait: HTMLImageElement | null
  home: { short: string; color: string }
  away: { short: string; color: string }
  homeScore: number
  awayScore: number
  scoringSide: 'home' | 'away'
  /** np. „R. Lewandowski 67'” */
  scorer: string
  /** np. „#3 w rankingu meczu · 765 pkt” */
  statLine: string
}

const RED = '#dc143c'
const WHITE = '#f4f4f4'

// Momenty na osi czasu (sekundy).
const T_GOAL = 2.2
const T_FAN = 3.9
const T_OUTRO = 9.1

/** Pierwszy format, który ta przeglądarka umie nagrać (Safari i nowy Chrome: MP4, reszta: WebM). */
export function pickMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null
  // MP4 tylko z H.264 — VP9 w MP4 nie odtworzy się na iPhonie ani w części aplikacji społecznościowych.
  const candidates = [
    'video/mp4;codecs=avc1.42E01F,mp4a.40.2',
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1,opus',
    'video/mp4;codecs=avc1',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ]
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? null
}

// --- deterministyczna „losowość”: ta sama klatka zawsze wygląda tak samo ---
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

interface Dot { x: number; y: number; c: string; ph: number; sp: number }
interface Confetti { x: number; vy: number; vx: number; c: string; ph: number; w: number }

const crowd: Dot[] = (() => {
  const r = rng(12)
  const dots: Dot[] = []
  for (let row = 0; row < 26; row++) {
    const y = 210 + row * 16
    const n = 46 + row * 2
    for (let i = 0; i < n; i++) {
      const pick = r()
      dots.push({
        x: (i + r() * 0.6) * (CLIP_W / n),
        y: y + r() * 6,
        c: pick < 0.42 ? RED : pick < 0.8 ? WHITE : pick < 0.9 ? '#ffd23f' : '#6b7a99',
        ph: r() * Math.PI * 2,
        sp: 2 + r() * 5,
      })
    }
  }
  return dots
})()

const confetti: Confetti[] = (() => {
  const r = rng(7)
  return Array.from({ length: 140 }, () => ({
    x: r() * CLIP_W,
    vy: 160 + r() * 260,
    vx: -40 + r() * 80,
    c: r() < 0.5 ? RED : r() < 0.85 ? WHITE : '#ffd23f',
    ph: r() * 10,
    w: 8 + r() * 10,
  }))
})()

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const easeOut = (v: number) => 1 - (1 - clamp01(v)) ** 3
const easeOutBack = (v: number) => {
  const x = clamp01(v), c = 1.70158
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2
}

/** Rysuje klatkę klipu dla czasu `t` (s). Ta sama funkcja służy do podglądu i do nagrania. */
export function drawFrame(ctx: CanvasRenderingContext2D, t: number, d: ClipData) {
  const goal = t >= T_GOAL
  const hype = goal ? Math.max(0.35, 1 - (t - T_GOAL) / 4) : 0.12 + (t / T_GOAL) * 0.15

  drawStadium(ctx, t, hype)
  drawGoalAndBall(ctx, t)

  // Błysk po golu.
  if (t >= T_GOAL && t < T_GOAL + 0.5) {
    ctx.fillStyle = `rgba(255,255,255,${0.85 * (1 - (t - T_GOAL) / 0.5)})`
    ctx.fillRect(0, 0, CLIP_W, CLIP_H)
  }

  // Wejście kibica — tło przyciemnione, żeby postać „wyskoczyła” z ekranu.
  if (t >= T_FAN) {
    ctx.fillStyle = `rgba(4,8,20,${0.55 * easeOut((t - T_FAN) / 0.6)})`
    ctx.fillRect(0, 0, CLIP_W, CLIP_H)
    drawSpotlight(ctx, t)
    drawFan(ctx, t, d)
    drawConfetti(ctx, t - T_FAN)
    drawFanTitle(ctx, t, d)
  }

  drawScoreboard(ctx, t, d)
  if (t >= T_GOAL + 0.1 && t < T_FAN + 0.4) drawGoalText(ctx, t, d)
  if (t >= T_OUTRO) drawOutro(ctx, t)
  drawWatermark(ctx)
}

function drawStadium(ctx: CanvasRenderingContext2D, t: number, hype: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, 640)
  sky.addColorStop(0, '#03060f')
  sky.addColorStop(1, '#0b1a33')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, CLIP_W, CLIP_H)

  // Jupitery.
  for (const x of [70, CLIP_W - 70]) {
    const g = ctx.createRadialGradient(x, 70, 4, x, 70, 260)
    g.addColorStop(0, 'rgba(255,255,230,0.95)')
    g.addColorStop(0.08, 'rgba(255,255,220,0.5)')
    g.addColorStop(1, 'rgba(255,255,220,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, CLIP_W, 500)
    ctx.fillStyle = '#fffbe0'
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) ctx.fillRect(x - 24 + j * 13, 52 + i * 12, 9, 8)
  }

  // Trybuny: pasy sektorów + kibice (migają, po golu skaczą).
  for (let row = 0; row < 26; row++) {
    ctx.fillStyle = row % 2 ? '#141b2b' : '#18203a'
    ctx.fillRect(0, 206 + row * 16, CLIP_W, 16)
  }
  for (const p of crowd) {
    const jump = Math.max(0, Math.sin(t * p.sp + p.ph)) * 9 * hype
    const lit = 0.55 + 0.45 * Math.sin(t * p.sp * 0.7 + p.ph)
    ctx.globalAlpha = 0.5 + 0.5 * lit
    ctx.fillStyle = p.c
    ctx.fillRect(p.x, p.y - jump, 7, 9)
  }
  ctx.globalAlpha = 1

  // Murawa w perspektywie z pasami koszenia.
  const top = 630
  for (let i = 0; i < 10; i++) {
    const y0 = top + ((CLIP_H - top) * (i / 10) ** 1.4)
    const y1 = top + ((CLIP_H - top) * ((i + 1) / 10) ** 1.4)
    ctx.fillStyle = i % 2 ? '#1f7a33' : '#238a3a'
    ctx.fillRect(0, y0, CLIP_W, y1 - y0 + 1)
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(110, top + 120)
  ctx.lineTo(CLIP_W - 110, top + 120)
  ctx.moveTo(110, top + 120)
  ctx.lineTo(30, CLIP_H)
  ctx.moveTo(CLIP_W - 110, top + 120)
  ctx.lineTo(CLIP_W - 30, CLIP_H)
  ctx.stroke()
}

function drawGoalAndBall(ctx: CanvasRenderingContext2D, t: number) {
  const gx = 180, gy = 600, gw = 360, gh = 150
  const bulge = t >= T_GOAL ? Math.sin(Math.min(1, (t - T_GOAL) / 0.5) * Math.PI) * 18 : 0

  // Siatka (wybrzusza się po trafieniu).
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = 2
  for (let i = 0; i <= 18; i++) {
    const x = gx + (gw / 18) * i
    const off = bulge * Math.sin((i / 18) * Math.PI)
    ctx.beginPath()
    ctx.moveTo(x, gy)
    ctx.lineTo(x + off * 0.3, gy + gh)
    ctx.stroke()
  }
  for (let j = 0; j <= 8; j++) {
    const y = gy + (gh / 8) * j
    ctx.beginPath()
    ctx.moveTo(gx, y)
    ctx.quadraticCurveTo(gx + gw / 2, y - bulge * Math.sin((j / 8) * Math.PI), gx + gw, y)
    ctx.stroke()
  }
  // Słupki i poprzeczka.
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 9
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(gx, gy + gh)
  ctx.lineTo(gx, gy)
  ctx.lineTo(gx + gw, gy)
  ctx.lineTo(gx + gw, gy + gh)
  ctx.stroke()

  // Piłka: z dołu ekranu łukiem w okienko.
  const s = 0.5, e = T_GOAL
  if (t < s) return
  const k = easeOut((t - s) / (e - s))
  const x0 = 250, y0 = 1180, x1 = 480, y1 = 640
  const x = x0 + (x1 - x0) * k
  const y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 220
  const r = 46 - 32 * k
  if (t > e + 0.8) return
  drawBall(ctx, x, y, r, t * 9)
}

function drawBall(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(spin)
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#111'
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    ctx.beginPath()
    ctx.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.22, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawScoreboard(ctx: CanvasRenderingContext2D, t: number, d: ClipData) {
  const goal = t >= T_GOAL
  const hs = d.homeScore - (!goal && d.scoringSide === 'home' ? 1 : 0)
  const as = d.awayScore - (!goal && d.scoringSide === 'away' ? 1 : 0)
  const w = 440, x = (CLIP_W - w) / 2, y = 130

  ctx.fillStyle = 'rgba(8,12,24,0.88)'
  roundRect(ctx, x, y, w, 76, 16)
  ctx.fill()
  ctx.fillStyle = d.home.color
  ctx.fillRect(x + 16, y + 18, 10, 40)
  ctx.fillStyle = d.away.color
  ctx.fillRect(x + w - 26, y + 18, 10, 40)

  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillStyle = '#fff'
  ctx.font = '800 34px system-ui, sans-serif'
  ctx.fillText(d.home.short, x + 40, y + 39)
  ctx.textAlign = 'right'
  ctx.fillText(d.away.short, x + w - 40, y + 39)

  // Wynik „pulsuje” przez chwilę po golu.
  const pop = goal && t < T_GOAL + 0.8 ? 1 + 0.35 * Math.sin(((t - T_GOAL) / 0.8) * Math.PI) : 1
  ctx.save()
  ctx.translate(CLIP_W / 2, y + 39)
  ctx.scale(pop, pop)
  ctx.textAlign = 'center'
  ctx.fillStyle = goal && t < T_GOAL + 1.5 ? '#ffd23f' : '#fff'
  ctx.font = '900 44px system-ui, sans-serif'
  ctx.fillText(`${hs} : ${as}`, 0, 2)
  ctx.restore()
}

function drawGoalText(ctx: CanvasRenderingContext2D, t: number, d: ClipData) {
  const k = easeOutBack((t - T_GOAL - 0.1) / 0.45)
  const fade = t > T_FAN ? 1 - (t - T_FAN) / 0.4 : 1
  ctx.save()
  ctx.globalAlpha = clamp01(fade)
  ctx.translate(CLIP_W / 2, 470)
  ctx.rotate(-0.06)
  ctx.scale(k, k)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '900 150px system-ui, sans-serif'
  ctx.lineWidth = 14
  ctx.strokeStyle = '#fff'
  ctx.strokeText('GOOOL!', 0, 0)
  ctx.fillStyle = RED
  ctx.fillText('GOOOL!', 0, 0)
  ctx.restore()

  ctx.save()
  ctx.globalAlpha = clamp01(fade) * clamp01((t - T_GOAL - 0.5) / 0.3)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#fff'
  ctx.font = '800 44px system-ui, sans-serif'
  ctx.fillText(`⚽ ${d.scorer}`, CLIP_W / 2, 590)
  ctx.restore()
}

function drawSpotlight(ctx: CanvasRenderingContext2D, t: number) {
  const a = 0.5 * easeOut((t - T_FAN) / 0.8)
  const g = ctx.createRadialGradient(CLIP_W / 2, 820, 40, CLIP_W / 2, 820, 520)
  g.addColorStop(0, `rgba(255,240,200,${a})`)
  g.addColorStop(1, 'rgba(255,240,200,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, CLIP_W, CLIP_H)
}

/** Kibic z rękami w górze (z szalikiem nad głową, jeśli go ma) — skacze w rytm dopingu. */
function drawFan(ctx: CanvasRenderingContext2D, t: number, d: ClipData) {
  const S = 2 // skala względem sylwetki 200×330 z AvatarFigure
  const enter = easeOutBack((t - T_FAN) / 0.7)
  const bounce = Math.abs(Math.sin((t - T_FAN) * 5.2)) * 22
  // Na końcu wejścia: szalik ~y=520 (pod podpisem), stopy ~y=1220.
  const baseY = 1260 + (1 - enter) * 760 - bounce
  const cx = CLIP_W / 2
  const shirt = d.awayKit ? RED : WHITE
  const shirtText = d.awayKit ? WHITE : RED
  const shorts = d.awayKit ? WHITE : RED
  const wave = Math.sin((t - T_FAN) * 7) * 0.12

  ctx.save()
  ctx.translate(cx, baseY - 330 * S)
  ctx.scale(S, S)
  ctx.lineCap = 'round'

  // Nogi.
  ctx.fillStyle = d.skinTone
  ctx.fillRect(-26, 236, 20, 60)
  ctx.fillRect(6, 236, 20, 60)
  ctx.fillStyle = RED
  ctx.fillRect(-28, 266, 24, 36)
  ctx.fillRect(4, 266, 24, 36)
  ctx.fillStyle = '#111'
  ctx.fillRect(-30, 300, 28, 10)
  ctx.fillRect(2, 300, 28, 10)
  // Spodenki.
  ctx.fillStyle = shorts
  ctx.fillRect(-36, 200, 72, 46)

  // Ręce w górze (machają).
  const handL = { x: -74 - wave * 80, y: -28 }
  const handR = { x: 74 + wave * 80, y: -28 }
  for (const [sx, h] of [[-40, handL], [40, handR]] as const) {
    ctx.strokeStyle = d.skinTone
    ctx.lineWidth = 14
    ctx.beginPath()
    ctx.moveTo(sx, 96)
    ctx.lineTo(h.x, h.y)
    ctx.stroke()
    ctx.strokeStyle = shirt
    ctx.lineWidth = 18
    ctx.beginPath()
    ctx.moveTo(sx, 96)
    ctx.lineTo(sx + (h.x - sx) * 0.28, 96 + (h.y - 96) * 0.28)
    ctx.stroke()
  }

  // Szalik rozciągnięty nad głową.
  if (d.scarf) {
    const n = 8
    for (let i = 0; i < n; i++) {
      const k0 = i / n, k1 = (i + 1) / n
      const x0 = handL.x + (handR.x - handL.x) * k0
      const x1 = handL.x + (handR.x - handL.x) * k1
      const sag = (k: number) => Math.sin(k * Math.PI) * 10
      ctx.fillStyle = i % 2 ? WHITE : RED
      ctx.beginPath()
      ctx.moveTo(x0, handL.y - 8 + sag(k0))
      ctx.lineTo(x1, handL.y - 8 + sag(k1))
      ctx.lineTo(x1, handL.y + 12 + sag(k1))
      ctx.lineTo(x0, handL.y + 12 + sag(k0))
      ctx.fill()
    }
    ctx.fillStyle = '#111'
    ctx.font = '900 9px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('POLSKA', 0, handL.y + 6 + 10)
  }

  // Koszulka z nazwiskiem i numerem.
  ctx.fillStyle = shirt
  ctx.beginPath()
  ctx.moveTo(-42, 86)
  ctx.lineTo(42, 86)
  ctx.lineTo(36, 206)
  ctx.lineTo(-36, 206)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = RED
  ctx.fillRect(-42, 86, 84, 6)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = shirtText
  ctx.font = '800 11px system-ui, sans-serif'
  ctx.fillText(d.jerseyName.slice(0, 12), 0, 116, 76)
  ctx.font = '900 46px system-ui, sans-serif'
  ctx.fillText(String(d.jerseyNumber), 0, 164)

  // Głowa: pikselowy portret albo rysowana twarz.
  // Duża głowa (styl „big head”), żeby portret było dobrze widać na telefonie.
  ctx.fillStyle = d.skinTone
  ctx.fillRect(-8, 74, 16, 16)
  if (d.portrait) {
    ctx.save()
    roundRect(ctx, -38, 0, 76, 80, 14)
    ctx.clip()
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(d.portrait, -40, 0, 80, 80)
    ctx.restore()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 3
    roundRect(ctx, -38, 0, 76, 80, 14)
    ctx.stroke()
  } else {
    ctx.fillStyle = d.skinTone
    ctx.beginPath()
    ctx.ellipse(0, 42, 32, 38, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = d.hairColor
    ctx.beginPath()
    ctx.ellipse(0, 18, 33, 18, 0, Math.PI, 0)
    ctx.fill()
    ctx.fillStyle = '#222'
    ctx.beginPath()
    ctx.arc(-12, 42, 3.4, 0, Math.PI * 2)
    ctx.arc(12, 42, 3.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#5a2a1a'
    ctx.beginPath()
    ctx.ellipse(0, 60, 11, 8, 0, 0, Math.PI)
    ctx.fill()
  }
  ctx.restore()
}

function drawConfetti(ctx: CanvasRenderingContext2D, dt: number) {
  for (const p of confetti) {
    const y = ((-60 + p.vy * dt + p.ph * 130) % (CLIP_H + 80)) - 40
    const x = p.x + p.vx * dt + Math.sin(dt * 3 + p.ph) * 22
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(dt * 4 + p.ph)
    ctx.fillStyle = p.c
    ctx.fillRect(-p.w / 2, -p.w / 4, p.w, p.w / 2)
    ctx.restore()
  }
}

function drawFanTitle(ctx: CanvasRenderingContext2D, t: number, d: ClipData) {
  const k = easeOutBack((t - T_FAN - 0.4) / 0.5)
  if (k <= 0) return
  ctx.save()
  ctx.translate(CLIP_W / 2, 300)
  ctx.scale(k, k)
  ctx.rotate(-0.04)
  ctx.fillStyle = RED
  roundRect(ctx, -300, -52, 600, 104, 14)
  ctx.fill()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  ctx.font = '900 70px system-ui, sans-serif'
  ctx.fillText('12. ZAWODNIK', 0, 4)
  ctx.restore()

  const a = clamp01((t - T_FAN - 0.9) / 0.4)
  ctx.save()
  ctx.globalAlpha = a
  ctx.textAlign = 'center'
  ctx.fillStyle = '#fff'
  ctx.font = '900 56px system-ui, sans-serif'
  ctx.fillText(`${d.nick}`, CLIP_W / 2, 410)
  ctx.fillStyle = '#ffd23f'
  ctx.font = '700 32px system-ui, sans-serif'
  ctx.fillText(d.statLine, CLIP_W / 2, 458)
  ctx.restore()
}

function drawOutro(ctx: CanvasRenderingContext2D, t: number) {
  const a = easeOut((t - T_OUTRO) / 0.5)
  ctx.fillStyle = `rgba(5,8,16,${0.88 * a})`
  ctx.fillRect(0, 0, CLIP_W, CLIP_H)
  ctx.save()
  ctx.globalAlpha = a
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  ctx.font = '900 64px system-ui, sans-serif'
  ctx.fillText(`${getBranding().logoEmoji} ${getBranding().appName}`, CLIP_W / 2, CLIP_H / 2 - 30)
  ctx.fillStyle = RED
  ctx.font = '800 40px system-ui, sans-serif'
  ctx.fillText(getBranding().hashtag, CLIP_W / 2, CLIP_H / 2 + 40)
  ctx.restore()
}

function drawWatermark(ctx: CanvasRenderingContext2D) {
  ctx.save()
  ctx.globalAlpha = 0.7
  ctx.textAlign = 'right'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#fff'
  ctx.font = '700 24px system-ui, sans-serif'
  ctx.fillText(`${getBranding().appName} · ${getBranding().hashtag}`, CLIP_W - 28, CLIP_H - 30)
  ctx.restore()
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Doping stadionu z syntezatora: szum tłumu, gwizdek i wybuch radości po golu. */
function crowdAudio(ac: AudioContext): { stream: MediaStream; stop: () => void } {
  const dest = ac.createMediaStreamDestination()
  const len = ac.sampleRate * 2
  const buf = ac.createBuffer(2, len, ac.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch)
    let last = 0
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
      data[i] = last * 3.5
    }
  }
  const noise = ac.createBufferSource()
  noise.buffer = buf
  noise.loop = true
  const band = ac.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 700
  band.Q.value = 0.5
  const gain = ac.createGain()
  const now = ac.currentTime
  const g = gain.gain
  g.setValueAtTime(0.25, now)
  g.linearRampToValueAtTime(0.4, now + T_GOAL - 0.1)
  g.linearRampToValueAtTime(1.4, now + T_GOAL + 0.15)
  g.exponentialRampToValueAtTime(0.6, now + T_GOAL + 3.5)
  g.setValueAtTime(0.6, now + T_OUTRO)
  g.linearRampToValueAtTime(0.0001, now + CLIP_SECONDS)
  noise.connect(band).connect(gain)
  gain.connect(dest)
  gain.connect(ac.destination)

  // Gwizdek sędziego na początku.
  const osc = ac.createOscillator()
  osc.frequency.value = 2900
  const vib = ac.createOscillator()
  vib.frequency.value = 28
  const vibGain = ac.createGain()
  vibGain.gain.value = 120
  vib.connect(vibGain).connect(osc.frequency)
  const og = ac.createGain()
  og.gain.setValueAtTime(0, now)
  og.gain.linearRampToValueAtTime(0.12, now + 0.05)
  og.gain.setValueAtTime(0.12, now + 0.35)
  og.gain.linearRampToValueAtTime(0, now + 0.4)
  osc.connect(og)
  og.connect(dest)
  og.connect(ac.destination)

  noise.start(now)
  osc.start(now)
  vib.start(now)
  osc.stop(now + 0.45)
  vib.stop(now + 0.45)
  return { stream: dest.stream, stop: () => noise.stop() }
}

/** Nagrywa klip w czasie rzeczywistym (10 s). Ekran musi być włączony — inaczej przeglądarka wstrzyma animację. */
export async function recordClip(
  canvas: HTMLCanvasElement,
  data: ClipData,
  opts: { sound: boolean; onProgress: (p: number) => void },
): Promise<{ blob: Blob; mime: string }> {
  const mime = pickMime()
  if (!mime) throw new Error('Ta przeglądarka nie umie nagrywać wideo.')

  canvas.width = CLIP_W
  canvas.height = CLIP_H
  const ctx = canvas.getContext('2d')!
  drawFrame(ctx, 0, data)

  const stream = canvas.captureStream(30)
  let ac: AudioContext | null = null
  let audio: ReturnType<typeof crowdAudio> | null = null
  if (opts.sound) {
    ac = new AudioContext()
    await ac.resume()
    audio = crowdAudio(ac)
    audio.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr))
  }

  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5_000_000 })
  const chunks: Blob[] = []
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  const done = new Promise<void>((resolve) => (recorder.onstop = () => resolve()))

  recorder.start(250)
  const start = performance.now()
  await new Promise<void>((resolve) => {
    const frame = () => {
      const t = (performance.now() - start) / 1000
      drawFrame(ctx, Math.min(t, CLIP_SECONDS), data)
      opts.onProgress(Math.min(1, t / CLIP_SECONDS))
      if (t >= CLIP_SECONDS) resolve()
      else requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  recorder.stop()
  await done
  stream.getTracks().forEach((tr) => tr.stop())
  audio?.stop()
  await ac?.close()

  return { blob: new Blob(chunks, { type: mime.split(';')[0] }), mime }
}
