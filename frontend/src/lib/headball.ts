/**
 * „Główki” — 1 na 1 z dużymi głowami, widok z boku. Własny silnik: stały krok fizyki 1/60 s,
 * piłka odbija się od głów, ciał, murawy, poprzeczek i ścian; kopnięcie daje mocny strzał.
 * Kibic gra po lewej (broni lewej bramki), bot po prawej.
 */

import type { Avatar } from '../api/types'

export const W = 800
export const H = 450
const GROUND = 400
const GOAL_W = 58
const GOAL_TOP = 245
const GRAVITY = 1500
const BALL_R = 15
const HEAD_R = 32
const BODY_R = 20
const SPEED = 270
const JUMP_V = 640
const KICK_TIME = 0.24
const STEP = 1 / 60

export type Difficulty = 'Easy' | 'Normal' | 'Hard'

export interface Input {
  left: boolean
  right: boolean
  jump: boolean
  kick: boolean
}

interface Player {
  x: number
  y: number // stopy
  vx: number
  vy: number
  onGround: boolean
  facing: 1 | -1
  kickT: number
  kickHit: boolean
  jumpHeld: boolean
}

interface Ball {
  x: number
  y: number
  vx: number
  vy: number
  angle: number
}

export const BOT: Record<Difficulty, { speed: number; think: number; jumpChance: number; kickRange: number; aim: number }> = {
  Easy: { speed: 0.55, think: 0.4, jumpChance: 0.15, kickRange: 26, aim: 70 },
  Normal: { speed: 0.8, think: 0.2, jumpChance: 0.45, kickRange: 36, aim: 35 },
  Hard: { speed: 1.05, think: 0.07, jumpChance: 0.85, kickRange: 46, aim: 10 },
}

/** Wygląd zawodnika w trybie areny: pełna sylwetka ze standu AI zamiast samej głowy. */
export type AvatarLook = Pick<Avatar, 'build' | 'skinTone' | 'hairColor' | 'jerseyName' | 'jerseyNumber' | 'awayKit' | 'scarf' | 'facePaint' | 'cap'>

export interface PlayerLook {
  name: string
  avatar: AvatarLook
  face: CanvasImageSource | null
  /** Kolor plakietki z imieniem i strony w HUD. */
  color: string
}

export interface GameOptions {
  /** Dwóch ludzi na jednym urządzeniu — prawy zawodnik dostaje drugie wejście zamiast bota. */
  versus?: boolean
  names?: [string, string]
}

const NO_INPUT: Input = { left: false, right: false, jump: false, kick: false }

export interface GameEvents {
  onGoal?: (scorer: 'me' | 'bot') => void
  onEnd?: (my: number, bot: number) => void
  onSound?: (kind: 'kick' | 'head' | 'post' | 'goal' | 'whistle') => void
}

export class HeadballGame {
  me!: Player
  bot!: Player
  ball!: Ball
  score = { me: 0, bot: 0 }
  timeLeft: number
  pause = 0 // przerwa po golu / przed startem
  banner: string | null = null
  finished = false
  private acc = 0
  private botInput: Input = { left: false, right: false, jump: false, kick: false }
  private botThink = 0
  private readonly cfg: (typeof BOT)[Difficulty]
  private readonly events: GameEvents
  readonly versus: boolean
  readonly names: [string, string]
  /** Kto cieszy się w trakcie przerwy po golu / po końcowym gwizdku. */
  celebrating: 'me' | 'bot' | 'both' | null = null

  constructor(difficulty: Difficulty, durationSeconds: number, events: GameEvents = {}, options: GameOptions = {}) {
    this.versus = !!options.versus
    this.names = options.names ?? ['TY', 'BOT']
    this.cfg = BOT[difficulty]
    this.timeLeft = durationSeconds
    this.events = events
    this.reset('me')
    this.pause = 1.2
    this.banner = 'START!'
  }

  private reset(kickoffTo: 'me' | 'bot') {
    const p = (x: number, facing: 1 | -1): Player => ({ x, y: GROUND, vx: 0, vy: 0, onGround: true, facing, kickT: 0, kickHit: false, jumpHeld: false })
    this.me = p(200, 1)
    this.bot = p(W - 200, -1)
    // Piłka spada na połowę drużyny, która straciła gola.
    this.ball = { x: kickoffTo === 'me' ? W / 2 - 40 : W / 2 + 40, y: 120, vx: 0, vy: 0, angle: 0 }
  }

  /** Przesuwa grę o `dt` sekund (realny czas klatki) — w środku stały krok fizyki. */
  update(dt: number, input: Input, input2: Input = NO_INPUT) {
    if (this.finished) return
    this.acc += Math.min(dt, 0.1)
    while (this.acc >= STEP) {
      this.acc -= STEP
      this.step(input, input2)
      if (this.finished) break
    }
  }

  private step(input: Input, input2: Input) {
    if (this.pause > 0) {
      this.pause -= STEP
      if (this.pause <= 0) {
        this.banner = null
        this.celebrating = null
        if (this.timeLeft <= 0) return this.end()
        this.events.onSound?.('whistle')
      }
      return
    }

    this.timeLeft -= STEP
    if (this.timeLeft <= 0) {
      this.timeLeft = 0
      this.banner = 'KONIEC!'
      this.pause = this.versus ? 2.5 : 1.5
      const { me, bot } = this.score
      this.celebrating = me > bot ? 'me' : bot > me ? 'bot' : 'both'
      this.events.onSound?.('whistle')
      return
    }

    if (!this.versus) this.thinkBot()
    this.movePlayer(this.me, input)
    this.movePlayer(this.bot, this.versus ? input2 : this.botInput)
    this.separatePlayers()
    this.moveBall()
    this.checkGoal()
  }

  private end() {
    this.finished = true
    this.events.onEnd?.(this.score.me, this.score.bot)
  }

  private movePlayer(p: Player, input: Input) {
    p.vx = (input.right ? 1 : 0) - (input.left ? 1 : 0)
    p.vx *= SPEED * (p === this.bot && !this.versus ? this.cfg.speed : 1)
    if (input.jump && !p.jumpHeld && p.onGround) {
      p.vy = -JUMP_V
      p.onGround = false
    }
    p.jumpHeld = input.jump
    if (input.kick && p.kickT <= 0) {
      p.kickT = KICK_TIME
      p.kickHit = false
    }
    if (p.kickT > 0) p.kickT -= STEP

    p.vy += GRAVITY * STEP
    p.x += p.vx * STEP
    p.y += p.vy * STEP
    if (p.y >= GROUND) {
      p.y = GROUND
      p.vy = 0
      p.onGround = true
    }
    p.x = Math.max(26, Math.min(W - 26, p.x))
  }

  private separatePlayers() {
    const a = this.me, b = this.bot
    const dx = b.x - a.x
    const overlapY = Math.abs(a.y - b.y) < 110
    const min = 2 * (HEAD_R - 4)
    if (overlapY && Math.abs(dx) < min) {
      const push = (min - Math.abs(dx)) / 2
      const s = dx >= 0 ? 1 : -1
      a.x -= push * s
      b.x += push * s
    }
  }

  private moveBall() {
    const b = this.ball
    b.vy += GRAVITY * STEP
    b.vx *= 0.9993
    b.x += b.vx * STEP
    b.y += b.vy * STEP
    b.angle += (b.vx * STEP) / BALL_R

    // Murawa.
    if (b.y > GROUND - BALL_R) {
      b.y = GROUND - BALL_R
      if (b.vy > 0) b.vy = -b.vy * 0.7
      if (Math.abs(b.vy) < 60) b.vy = 0
      b.vx *= 0.985
    }
    // Sufit i ściany (za bramkami).
    if (b.y < BALL_R) {
      b.y = BALL_R
      b.vy = Math.abs(b.vy) * 0.8
    }
    if (b.x < BALL_R) {
      b.x = BALL_R
      b.vx = Math.abs(b.vx) * 0.6
    }
    if (b.x > W - BALL_R) {
      b.x = W - BALL_R
      b.vx = -Math.abs(b.vx) * 0.6
    }

    // Poprzeczki (prostokąty) — piłka nie wpada do bramki od góry.
    for (const [x0, x1] of [[0, GOAL_W], [W - GOAL_W, W]] as const) {
      if (this.collideRect(x0, GOAL_TOP - 5, x1, GOAL_TOP + 5)) this.events.onSound?.('post')
    }

    for (const p of [this.me, this.bot]) {
      this.collideCircle(p, p.x, p.y - 30, BODY_R, 0.5, 0)
      if (this.collideCircle(p, p.x, p.y - 78, HEAD_R, 0.55, 80)) {
        // Główka „celuje” w stronę, w którą patrzy zawodnik.
        this.ball.vx = this.ball.vx * 0.5 + p.facing * 260
        this.events.onSound?.('head')
      }
      this.tryKick(p)
    }

    const speed = Math.hypot(b.vx, b.vy)
    if (speed > 1300) {
      b.vx *= 1300 / speed
      b.vy *= 1300 / speed
    }
  }

  private collideCircle(p: Player, cx: number, cy: number, r: number, e: number, boost: number) {
    const b = this.ball
    const dx = b.x - cx, dy = b.y - cy
    const dist = Math.hypot(dx, dy)
    const min = r + BALL_R
    if (dist >= min || dist === 0) return false
    const nx = dx / dist, ny = dy / dist
    b.x = cx + nx * min
    b.y = cy + ny * min
    // Opadający zawodnik nie „wystrzeliwuje” piłki — liczy się tylko wybicie w górę (główka z wyskoku).
    const rvx = b.vx - p.vx, rvy = b.vy - Math.min(p.vy, 0)
    const vn = rvx * nx + rvy * ny
    if (vn < 0) {
      b.vx -= (1 + e) * vn * nx
      b.vy -= (1 + e) * vn * ny
      b.vx += nx * boost
      b.vy += ny * boost
      return true
    }
    return false
  }

  private collideRect(x0: number, y0: number, x1: number, y1: number) {
    const b = this.ball
    const qx = Math.max(x0, Math.min(b.x, x1)), qy = Math.max(y0, Math.min(b.y, y1))
    const dx = b.x - qx, dy = b.y - qy
    const d = Math.hypot(dx, dy)
    if (d >= BALL_R || d === 0) return false
    const nx = dx / d, ny = dy / d
    b.x = qx + nx * BALL_R
    b.y = qy + ny * BALL_R
    const vn = b.vx * nx + b.vy * ny
    if (vn < 0) {
      b.vx -= 1.7 * vn * nx
      b.vy -= 1.7 * vn * ny
      return true
    }
    return false
  }

  /** Stopa w trakcie wymachu: punkt przed zawodnikiem, nisko. */
  footOf(p: { x: number; y: number; facing: 1 | -1; kickT: number }) {
    const swing = p.kickT > 0 ? Math.sin(((KICK_TIME - p.kickT) / KICK_TIME) * Math.PI) : 0
    return { x: p.x + p.facing * (14 + 26 * swing), y: p.y - 10 - 14 * swing, swing }
  }

  private tryKick(p: Player) {
    if (p.kickT <= 0 || p.kickHit) return
    const f = this.footOf(p)
    const b = this.ball
    if (Math.hypot(b.x - f.x, b.y - f.y) > BALL_R + 18) return
    p.kickHit = true
    // Piłka nisko → strzał płaski z podcinką; wyżej → bardziej w górę.
    const lift = b.y < p.y - 40 ? 520 : 360
    b.vx = p.facing * 760 + p.vx * 0.3
    b.vy = -lift
    this.events.onSound?.('kick')
  }

  private checkGoal() {
    const b = this.ball
    let scorer: 'me' | 'bot' | null = null
    if (b.x + BALL_R < GOAL_W && b.y > GOAL_TOP) scorer = 'bot'
    else if (b.x - BALL_R > W - GOAL_W && b.y > GOAL_TOP) scorer = 'me'
    if (!scorer) return
    this.score[scorer]++
    this.banner = this.versus ? `GOL! ${this.names[scorer === 'me' ? 0 : 1]}` : scorer === 'me' ? 'GOOOL!' : 'Gol dla bota…'
    this.celebrating = scorer
    this.pause = 1.6
    this.events.onGoal?.(scorer)
    this.events.onSound?.('goal')
    this.reset(scorer === 'me' ? 'bot' : 'me')
  }

  /** Bot: ustawia się za piłką (od strony własnej bramki), skacze do wysokich piłek, kopie z bliska. */
  private thinkBot() {
    this.botThink -= STEP
    if (this.botThink <= 0) this.botThink = this.cfg.think
    aiInput(this, this.bot, -1, this.cfg, this.botInput, this.botThink === this.cfg.think)
  }

  // ---------- rysowanie ----------

  render(ctx: CanvasRenderingContext2D, faces: { me: CanvasImageSource | null }, t: number, looks?: [PlayerLook, PlayerLook]) {
    drawPitch(ctx, t)
    drawGoal(ctx, 0, 1)
    drawGoal(ctx, W, -1)
    if (looks) {
      // Oba w tym samym stroju? Prawy gra w komplecie wyjazdowym — jak w prawdziwym meczu.
      const clash = looks[0].avatar.awayKit === looks[1].avatar.awayKit
      const c = this.celebrating
      drawAvatarPlayer(ctx, this.me, looks[0], looks[0].avatar.awayKit, this.footOf(this.me), t, c === 'me' || c === 'both')
      drawAvatarPlayer(ctx, this.bot, looks[1], clash ? !looks[1].avatar.awayKit : looks[1].avatar.awayKit, this.footOf(this.bot), t, c === 'bot' || c === 'both')
    } else {
      drawPlayer(ctx, this.me, '#dc143c', '#ffffff', '12', faces.me, this.footOf(this.me))
      drawPlayer(ctx, this.bot, '#1f4fa8', '#ffd23f', '9', null, this.footOf(this.bot))
    }
    drawBall(ctx, this.ball)
    drawHud(ctx, this.score, this.timeLeft, looks ? [[looks[0].name, looks[0].color], [looks[1].name, looks[1].color]] : undefined)
    if (this.banner) drawBanner(ctx, this.banner)
  }
}

// --- grafika (prosta, wektorowa — szybka na telefonie) ---

const crowdDots = Array.from({ length: 360 }, (_, i) => ({
  x: (i * 53.7) % W,
  y: 40 + ((i * 29.3) % 150),
  c: i % 3 === 0 ? '#dc143c' : i % 3 === 1 ? '#f4f4f4' : '#5d6b8a',
  ph: i * 0.7,
}))

function drawPitch(ctx: CanvasRenderingContext2D, t: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND)
  sky.addColorStop(0, '#060a16')
  sky.addColorStop(1, '#13233f')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#141b2b'
  ctx.fillRect(0, 30, W, 175)
  for (const d of crowdDots) {
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 3 + d.ph)
    ctx.fillStyle = d.c
    ctx.fillRect(d.x, d.y - Math.max(0, Math.sin(t * 4 + d.ph)) * 3, 5, 6)
  }
  ctx.globalAlpha = 1
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? '#1f7a33' : '#238a3a'
    ctx.fillRect((W / 10) * i, 205, W / 10 + 1, GROUND - 205)
  }
  ctx.fillStyle = '#1a6a2c'
  ctx.fillRect(0, GROUND, W, H - GROUND)
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(W / 2, 215)
  ctx.lineTo(W / 2, GROUND)
  ctx.moveTo(0, GROUND)
  ctx.lineTo(W, GROUND)
  ctx.stroke()
}

function drawGoal(ctx: CanvasRenderingContext2D, edge: number, dir: 1 | -1) {
  const x0 = edge, x1 = edge + dir * GOAL_W
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'
  ctx.lineWidth = 1.5
  for (let y = GOAL_TOP; y <= GROUND; y += 14) {
    ctx.beginPath()
    ctx.moveTo(x0, y)
    ctx.lineTo(x1, y)
    ctx.stroke()
  }
  for (let i = 0; i <= 4; i++) {
    const x = x0 + (dir * GOAL_W * i) / 4
    ctx.beginPath()
    ctx.moveTo(x, GOAL_TOP)
    ctx.lineTo(x, GROUND)
    ctx.stroke()
  }
  ctx.fillStyle = '#fff'
  ctx.fillRect(Math.min(x0, x1), GOAL_TOP - 5, GOAL_W, 10)
  ctx.fillRect(x1 - (dir > 0 ? 4 : 0), GOAL_TOP, 4, GROUND - GOAL_TOP)
}

function drawPlayer(
  ctx: CanvasRenderingContext2D, p: Player, shirt: string, numberColor: string, label: string,
  face: CanvasImageSource | null, foot: { x: number; y: number; swing: number },
) {
  // Noga zakroczna + kopiąca.
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#e8b48a'
  ctx.lineWidth = 9
  ctx.beginPath()
  ctx.moveTo(p.x - p.facing * 7, p.y - 22)
  ctx.lineTo(p.x - p.facing * 9, p.y - 4)
  ctx.moveTo(p.x + p.facing * 5, p.y - 22)
  ctx.lineTo(foot.x, foot.y)
  ctx.stroke()
  ctx.fillStyle = '#111'
  ctx.beginPath()
  ctx.ellipse(foot.x + p.facing * 4, foot.y + 2, 11, 6, 0, 0, Math.PI * 2)
  ctx.ellipse(p.x - p.facing * 7, p.y - 1, 10, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  // Korpus.
  ctx.fillStyle = shirt
  ctx.beginPath()
  ctx.roundRect(p.x - 19, p.y - 52, 38, 32, 8)
  ctx.fill()
  ctx.fillStyle = numberColor
  ctx.font = '900 16px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, p.x, p.y - 36)
  // Duża głowa.
  const hx = p.x, hy = p.y - 78
  ctx.save()
  ctx.beginPath()
  ctx.arc(hx, hy, HEAD_R, 0, Math.PI * 2)
  ctx.closePath()
  if (face) {
    ctx.clip()
    ctx.imageSmoothingEnabled = false
    // Portret patrzy w stronę gry (lustrzane odbicie dla gracza po prawej).
    ctx.translate(hx, hy)
    ctx.scale(p.facing, 1)
    ctx.drawImage(face, -HEAD_R - 2, -HEAD_R - 2, HEAD_R * 2 + 4, HEAD_R * 2 + 4)
  } else {
    ctx.fillStyle = '#d9a37a'
    ctx.fill()
    ctx.fillStyle = '#2a1a10'
    ctx.beginPath()
    ctx.arc(hx, hy - 6, HEAD_R, Math.PI, 0)
    ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.arc(hx + p.facing * 10, hy + 2, 7, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#111'
    ctx.beginPath()
    ctx.arc(hx + p.facing * 12, hy + 3, 3.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#6a2a1a'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(hx + p.facing * 6, hy + 14, 8, 0.2, Math.PI - 0.2)
    ctx.stroke()
  }
  ctx.restore()
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(hx, hy, HEAD_R, 0, Math.PI * 2)
  ctx.stroke()
}

const KIT_RED = '#dc143c'
const KIT_WHITE = '#f4f4f4'

/**
 * Pełna sylwetka ze standu w stylu „dużych głów”: budowa ciała, kolor skóry i włosów, strój domowy/wyjazdowy
 * z numerem, szalik, czapka, barwy na twarzy i pikselowy portret. Głowa jest w tym samym miejscu co hitbox (y-78).
 */
function drawAvatarPlayer(
  ctx: CanvasRenderingContext2D, p: Player, look: PlayerLook, away: boolean,
  foot: { x: number; y: number; swing: number }, t: number, celebrate: boolean,
) {
  const a = look.avatar, f = p.facing, x = p.x, y = p.y
  const shirt = away ? KIT_RED : KIT_WHITE, text = away ? KIT_WHITE : KIT_RED, shorts = away ? KIT_WHITE : KIT_RED
  const sh = a.build === 'slim' ? 14 : a.build === 'broad' ? 20 : 17
  const running = p.onGround && Math.abs(p.vx) > 1
  const phase = running ? Math.sin(p.x * 0.09) : 0
  const hop = celebrate && p.onGround ? -Math.abs(Math.sin(t * 9)) * 10 : 0
  const by = y + hop

  ctx.lineCap = 'round'
  // Nogi: zakroczna biegnie, druga kopie albo biegnie.
  const leg = (hx: number, fx: number, fy: number) => {
    const kx = (hx + fx) / 2, ky = (by - 22 + fy) / 2
    ctx.strokeStyle = a.skinTone; ctx.lineWidth = 9
    ctx.beginPath(); ctx.moveTo(hx, by - 22); ctx.lineTo(fx, fy); ctx.stroke()
    ctx.strokeStyle = KIT_RED; ctx.lineWidth = 10
    ctx.beginPath(); ctx.moveTo(kx + (fx - kx) * 0.15, ky + (fy - ky) * 0.15); ctx.lineTo(fx, fy - 3); ctx.stroke()
    ctx.fillStyle = '#111'
    ctx.beginPath(); ctx.ellipse(fx + f * 4, fy + 1, 10, 5.5, 0, 0, Math.PI * 2); ctx.fill()
  }
  leg(x - f * 5, x - f * 8 - phase * 9, by - 3 - Math.max(0, -phase) * 6)
  if (p.kickT > 0) leg(x + f * 5, foot.x, foot.y + hop)
  else leg(x + f * 5, x + f * 9 + phase * 9, by - 3 - Math.max(0, phase) * 6)

  // Ręce: wymach w biegu, w górze przy cieszynce.
  const arm = (side: -1 | 1) => {
    const sx = x + side * (sh - 2), sy = by - 52
    const ang = celebrate ? side * (2.15 + Math.sin(t * 10 + side) * 0.2) : side * 0.25 + (side === f ? -phase : phase) * 0.7
    const ex = sx + Math.sin(ang) * 26, ey = sy + Math.cos(ang) * 26
    ctx.strokeStyle = a.skinTone; ctx.lineWidth = 8
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke()
    ctx.strokeStyle = shirt; ctx.lineWidth = 11
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.sin(ang) * 9, sy + Math.cos(ang) * 9); ctx.stroke()
  }
  arm(f === 1 ? -1 : 1)

  // Spodenki i koszulka.
  ctx.fillStyle = shorts
  ctx.beginPath(); ctx.roundRect(x - 14, by - 31, 28, 13, 4); ctx.fill()
  ctx.fillStyle = shirt
  ctx.beginPath()
  ctx.moveTo(x - sh, by - 57); ctx.quadraticCurveTo(x, by - 61, x + sh, by - 57)
  ctx.lineTo(x + 13, by - 28); ctx.lineTo(x - 13, by - 28); ctx.closePath(); ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 1; ctx.stroke()
  ctx.strokeStyle = text; ctx.lineWidth = 2.5
  ctx.beginPath(); ctx.moveTo(x - sh + 3, by - 51); ctx.lineTo(x + sh - 3, by - 51); ctx.stroke()
  ctx.fillStyle = text
  ctx.font = '900 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(String(a.jerseyNumber), x, by - 38)
  arm(f === 1 ? 1 : -1)

  // Szyja i szalik.
  ctx.fillStyle = a.skinTone
  ctx.fillRect(x - 5, by - 63, 10, 8)
  if (a.scarf) {
    ctx.fillStyle = KIT_RED
    ctx.beginPath(); ctx.roundRect(x - 13, by - 62, 26, 7, 3); ctx.fill()
    // Koniec szalika zwisa przy ramieniu, żeby nie zasłaniać numeru.
    ctx.save(); ctx.translate(x - f * (sh - 3), by - 57); ctx.rotate(f * 0.2 + Math.sin(t * 6 + p.x * 0.05) * (running ? 0.3 : 0.05))
    ctx.fillStyle = KIT_WHITE; ctx.fillRect(-3, 0, 6, 16)
    ctx.fillStyle = KIT_RED; ctx.fillRect(-3, 5, 6, 3.5); ctx.fillRect(-3, 12, 6, 3.5)
    ctx.restore()
  }

  // Głowa: zaokrąglony kwadrat jak na awatarze, w miejscu hitboxu.
  const hx = x, hy = by - 78, hw = 29, hh = 32
  ctx.save()
  ctx.beginPath(); ctx.roundRect(hx - hw, hy - hh, hw * 2, hh * 2, 13); ctx.closePath()
  if (look.face) {
    ctx.save(); ctx.clip()
    ctx.imageSmoothingEnabled = false
    ctx.translate(hx, hy); ctx.scale(f, 1)
    ctx.drawImage(look.face, -hh, -hh, hh * 2, hh * 2)
    ctx.restore()
  } else {
    ctx.fillStyle = a.skinTone; ctx.fill()
    ctx.save(); ctx.clip()
    ctx.fillStyle = a.hairColor
    ctx.fillRect(hx - hw, hy - hh, hw * 2, 15)
    ctx.beginPath(); ctx.ellipse(hx - f * 10, hy - hh + 14, 22, 9, 0, 0, Math.PI); ctx.fill()
    ctx.restore()
    for (const ex of [-9, 9]) {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx + ex + f * 5, hy + 1, 5.5, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(hx + ex + f * 7, hy + 2, 2.8, 0, Math.PI * 2); ctx.fill()
    }
    ctx.strokeStyle = '#5a2a1a'; ctx.lineWidth = 2.5
    ctx.beginPath()
    if (celebrate) { ctx.fillStyle = '#5a2a1a'; ctx.ellipse(hx + f * 4, hy + 15, 7, 6, 0, 0, Math.PI * 2); ctx.fill() }
    else { ctx.arc(hx + f * 4, hy + 11, 7, 0.25, Math.PI - 0.25); ctx.stroke() }
    if (a.facePaint) {
      for (const cx of [hx - 20 + f * 3, hx + 13 + f * 3]) {
        ctx.fillStyle = KIT_WHITE; ctx.fillRect(cx, hy + 5, 8, 3.5)
        ctx.fillStyle = KIT_RED; ctx.fillRect(cx, hy + 8.5, 8, 3.5)
      }
    }
  }
  ctx.restore()
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2
  ctx.beginPath(); ctx.roundRect(hx - hw, hy - hh, hw * 2, hh * 2, 13); ctx.stroke()
  if (look.face && a.facePaint) {
    ctx.fillStyle = KIT_WHITE; ctx.fillRect(hx - f * 22 - 4, hy + 8, 9, 4)
    ctx.fillStyle = KIT_RED; ctx.fillRect(hx - f * 22 - 4, hy + 12, 9, 4)
  }
  if (a.cap) {
    ctx.fillStyle = KIT_RED
    ctx.beginPath(); ctx.ellipse(hx, hy - hh + 3, hw + 1, 15, 0, Math.PI, 0); ctx.fill()
    ctx.fillStyle = KIT_WHITE; ctx.fillRect(hx - hw - 1, hy - hh + 1, hw * 2 + 2, 5)
    ctx.fillStyle = KIT_RED
    ctx.beginPath(); ctx.moveTo(hx + f * (hw - 6), hy - hh + 1); ctx.quadraticCurveTo(hx + f * (hw + 18), hy - hh, hx + f * (hw + 20), hy - hh + 7)
    ctx.lineTo(hx + f * (hw - 6), hy - hh + 7); ctx.closePath(); ctx.fill()
  }

  // Plakietka z nickiem nad głową.
  const name = look.name.length > 12 ? look.name.slice(0, 11) + '…' : look.name
  ctx.font = '800 13px system-ui, sans-serif'
  const tw = ctx.measureText(name).width + 16
  const ty = hy - hh - (a.cap ? 26 : 16)
  ctx.fillStyle = look.color
  ctx.beginPath(); ctx.roundRect(hx - tw / 2, ty - 10, tw, 20, 10); ctx.fill()
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(name, hx, ty + 0.5)
}

function drawBall(ctx: CanvasRenderingContext2D, b: Ball) {
  ctx.save()
  ctx.translate(b.x, b.y)
  ctx.rotate(b.angle)
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.arc(0, 0, BALL_R, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#111'
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    ctx.beginPath()
    ctx.arc(Math.cos(a) * BALL_R * 0.65, Math.sin(a) * BALL_R * 0.65, BALL_R * 0.22, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(0, 0, BALL_R * 0.28, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawHud(ctx: CanvasRenderingContext2D, score: { me: number; bot: number }, time: number, labels?: [[string, string], [string, string]]) {
  const half = labels ? 190 : 110
  ctx.fillStyle = 'rgba(5,8,16,0.85)'
  ctx.beginPath()
  ctx.roundRect(W / 2 - half, 8, half * 2, 44, 10)
  ctx.fill()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  ctx.font = '900 26px system-ui, sans-serif'
  ctx.fillText(`${score.me} : ${score.bot}`, W / 2, 31)
  ctx.font = '700 14px system-ui, sans-serif'
  const [l, r] = labels ?? [['TY', '#dc143c'], ['BOT', '#8fb0ff']]
  const fit = (s: string) => (s.length > 14 ? s.slice(0, 13) + '…' : s)
  ctx.fillStyle = l[1]
  ctx.textAlign = labels ? 'left' : 'center'
  ctx.fillText(fit(l[0]), labels ? W / 2 - half + 14 : W / 2 - 80, 31)
  ctx.fillStyle = r[1]
  ctx.textAlign = labels ? 'right' : 'center'
  ctx.fillText(fit(r[0]), labels ? W / 2 + half - 14 : W / 2 + 80, 31)
  ctx.textAlign = 'center'
  ctx.fillStyle = time <= 10 ? '#ffd23f' : '#cfd6e6'
  ctx.font = '700 15px system-ui, sans-serif'
  ctx.fillText(`${Math.ceil(time)} s`, W / 2, 66)
}

function drawBanner(ctx: CanvasRenderingContext2D, text: string) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.fillRect(0, 0, W, H)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '900 italic 64px system-ui, sans-serif'
  ctx.lineWidth = 8
  ctx.strokeStyle = '#fff'
  ctx.strokeText(text, W / 2, H / 2 - 20)
  ctx.fillStyle = '#dc143c'
  ctx.fillText(text, W / 2, H / 2 - 20)
}

/** Proste dźwięki z syntezatora (bez plików). */
export function createSfx() {
  let ac: AudioContext | null = null
  const tone = (freq: number, dur: number, type: OscillatorType, vol: number, slide = 0) => {
    ac ??= new AudioContext()
    const o = ac.createOscillator(), g = ac.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, ac.currentTime)
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, ac.currentTime + dur)
    g.gain.setValueAtTime(vol, ac.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur)
    o.connect(g).connect(ac.destination)
    o.start()
    o.stop(ac.currentTime + dur)
  }
  return {
    play(kind: 'kick' | 'head' | 'post' | 'goal' | 'whistle') {
      if (kind === 'kick') tone(140, 0.12, 'square', 0.15, 0.5)
      else if (kind === 'head') tone(220, 0.08, 'triangle', 0.15, 0.7)
      else if (kind === 'post') tone(900, 0.25, 'sine', 0.12, 0.9)
      else if (kind === 'goal') { tone(523, 0.2, 'square', 0.1); setTimeout(() => tone(659, 0.2, 'square', 0.1), 150); setTimeout(() => tone(784, 0.4, 'square', 0.1), 300) }
      else tone(2900, 0.35, 'sine', 0.08)
    },
    close() {
      void ac?.close()
    },
  }
}

/**
 * Sztuczna inteligencja zawodnika. `dir` = kierunek ataku (+1 w prawo, -1 w lewo).
 * `decide` = czy w tej klatce bot „myśli” (co `think` s) — reakcja ma opóźnienie zależne od poziomu.
 */
export function aiInput(
  g: HeadballGame, p: { x: number; y: number }, dir: 1 | -1,
  cfg: (typeof BOT)[Difficulty], out: Input, decide: boolean,
) {
  const b = g.ball
  const behind = dir < 0 ? b.x > p.x - 10 : b.x < p.x + 10 // piłka między zawodnikiem a jego bramką
  if (decide) {
    let target = behind ? b.x - dir * 45 : b.x - dir * (22 + (Math.random() - 0.5) * cfg.aim)
    // Obrona: piłka leci w stronę własnej bramki i jest przed nami → wracaj na linię bramki.
    const ownGoalX = dir < 0 ? W - GOAL_W - 22 : GOAL_W + 22
    if (-dir * b.vx > 200 && behind) target = ownGoalX
    // Nie zapuszczaj się pod cudzą bramkę — piłka odbita od ściany przeleci nad głową.
    const deepest = dir < 0 ? W * 0.3 : W * 0.7
    target = dir < 0 ? Math.max(deepest, target) : Math.min(deepest, target)
    target = Math.max(40, Math.min(W - 40, target))
    const dx = target - p.x
    out.left = dx < -8
    out.right = dx > 8
    const close = Math.abs(b.x - p.x) < 80
    const highBall = close && !behind && b.y < p.y - 120 && b.vy > -200 && Math.random() < cfg.jumpChance
    // Piłka nisko tuż za plecami: przeskocz ją zamiast wpychać do własnej bramki.
    const hurdle = behind && Math.abs(b.x - p.x) < 55 && b.y > p.y - 60
    out.jump = highBall || hurdle
  }
  const f = g.footOf(p as Parameters<HeadballGame['footOf']>[0])
  out.kick = Math.hypot(b.x - f.x, b.y - f.y) < cfg.kickRange && !behind
}
