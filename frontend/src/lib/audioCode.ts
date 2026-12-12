/**
 * Znak dźwiękowy transmisji („audio watermark”): nakładka TV nadaje rotujący kod check-inu
 * tonami w paśmie ~15–19 kHz (dla większości dorosłych niesłyszalnym lub ledwo słyszalnym),
 * a telefon kibica słucha mikrofonem i sam melduje go na mecz.
 *
 * Ramka: ton START (160 ms) + 9 symboli MFSK (16 tonów = 4 bity, po 100 ms, 70 ms przerwy):
 * 8 symboli niesie 30 bitów kodu (6 znaków × 5 bitów), 9. to suma kontrolna.
 */

export const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // ten sam co w TvCodeService
const BASE = 15000
const STEP = 250
const START_FREQ = 14500
const START_MS = 160
const SYMBOL_MS = 100
const GAP_MS = 70
const PAUSE_MS = 600
const SYMBOLS = 9

export const toneFreq = (symbol: number) => BASE + symbol * STEP

export function encode(code: string): number[] {
  const c = code.toUpperCase()
  if (c.length !== 6) throw new Error('Kod musi mieć 6 znaków')
  let value = 0
  for (const ch of c) {
    const i = ALPHABET.indexOf(ch)
    if (i < 0) throw new Error(`Niedozwolony znak: ${ch}`)
    value = value * 32 + i
  }
  value *= 4 // 30 → 32 bity
  const nibbles = Array.from({ length: 8 }, (_, i) => Math.floor(value / 16 ** (7 - i)) % 16)
  return [...nibbles, checksum(nibbles)]
}

export function decode(symbols: number[]): string | null {
  if (symbols.length !== SYMBOLS) return null
  const nibbles = symbols.slice(0, 8)
  if (checksum(nibbles) !== symbols[8]) return null
  let value = nibbles.reduce((v, n) => v * 16 + n, 0) / 4
  if (!Number.isInteger(value)) return null
  let code = ''
  for (let i = 0; i < 6; i++) {
    code = ALPHABET[value % 32] + code
    value = Math.floor(value / 32)
  }
  return code
}

/** Suma ważona — wyłapuje też zamianę kolejności symboli. */
const checksum = (n: number[]) => n.reduce((s, x, i) => s + (i + 1) * x, 0) % 16

/** Jedna ramka + pauza jako próbki PCM (mono). Zapętlona daje ciągły znak. */
export function synthesize(code: string, sampleRate: number, amplitude = 0.5): Float32Array {
  const parts: [number | null, number][] = [[START_FREQ, START_MS], [null, GAP_MS]]
  for (const s of encode(code)) parts.push([toneFreq(s), SYMBOL_MS], [null, GAP_MS])
  parts.push([null, PAUSE_MS])
  const total = parts.reduce((t, [, ms]) => t + Math.round((ms * sampleRate) / 1000), 0)
  const out = new Float32Array(total)
  const ramp = Math.round(0.005 * sampleRate) // 5 ms narastania — bez trzasków
  let pos = 0
  for (const [freq, ms] of parts) {
    const n = Math.round((ms * sampleRate) / 1000)
    if (freq) {
      for (let i = 0; i < n; i++) {
        const env = Math.min(1, i / ramp, (n - 1 - i) / ramp)
        out[pos + i] = amplitude * env * Math.sin((2 * Math.PI * freq * i) / sampleRate)
      }
    }
    pos += n
  }
  return out
}

/** Nadajnik dla nakładki TV: zapętlony bufor, podmieniany przy zmianie kodu. */
export class AudioBeacon {
  private ctx: AudioContext | null = null
  private source: AudioBufferSourceNode | null = null
  private code: string | null = null

  async start(code: string) {
    this.ctx ??= new AudioContext()
    await this.ctx.resume()
    if (code === this.code && this.source) return
    this.stopSource()
    const pcm = synthesize(code, this.ctx.sampleRate)
    const buffer = this.ctx.createBuffer(1, pcm.length, this.ctx.sampleRate)
    buffer.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0)
    this.source = this.ctx.createBufferSource()
    this.source.buffer = buffer
    this.source.loop = true
    this.source.connect(this.ctx.destination)
    this.source.start()
    this.code = code
  }

  private stopSource() {
    this.source?.stop()
    this.source?.disconnect()
    this.source = null
    this.code = null
  }

  stop() {
    this.stopSource()
    void this.ctx?.close()
    this.ctx = null
  }
}

/**
 * Odbiornik: FFT z mikrofonu co ~12 ms, wybór najsilniejszego z 17 tonów (z progiem nad szumem),
 * odszumianie krótkich zakłóceń, a potem składanie ramki START + 9 symboli.
 */
export class AudioCodeListener {
  private ctx: AudioContext | null = null
  private stream: MediaStream | null = null
  private timer = 0
  level = 0
  private readonly onCode: (code: string) => void

  constructor(onCode: (code: string) => void) {
    this.onCode = onCode
  }

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    })
    this.ctx = new AudioContext()
    await this.ctx.resume()
    const analyser = this.ctx.createAnalyser()
    analyser.fftSize = 1024 // okno ~21 ms — krótsze niż przerwa między symbolami
    analyser.smoothingTimeConstant = 0
    this.ctx.createMediaStreamSource(this.stream).connect(analyser)

    const binHz = this.ctx.sampleRate / analyser.fftSize
    const freqs = [...Array.from({ length: 16 }, (_, i) => toneFreq(i)), START_FREQ]
    const bins = freqs.map((f) => Math.round(f / binHz))
    const data = new Float32Array(analyser.frequencyBinCount)
    const decoder = new FrameDecoder(this.onCode)

    this.timer = window.setInterval(() => {
      analyser.getFloatFrequencyData(data)
      const powers = bins.map((b) => Math.max(data[b - 1], data[b], data[b + 1]))
      const sorted = [...powers].sort((a, b) => a - b)
      const noise = sorted[Math.floor(sorted.length / 2)]
      const best = powers.indexOf(sorted[sorted.length - 1])
      const margin = sorted[sorted.length - 1] - noise
      const second = sorted[sorted.length - 1] - sorted[sorted.length - 2]
      this.level = Math.max(0, Math.min(1, margin / 40))
      const tone = margin > 14 && second > 6 ? (best === 16 ? START : best) : SILENCE
      decoder.push(tone, performance.now())
    }, 12)
  }

  stop() {
    clearInterval(this.timer)
    this.stream?.getTracks().forEach((t) => t.stop())
    void this.ctx?.close()
    this.ctx = null
    this.stream = null
  }
}

const START = 100
const SILENCE = -1
const DEBOUNCE_MS = 20

/** Maszyna stanów: zamienia strumień wykryć na odcinki (ton, czas trwania) i składa z nich ramkę. */
export class FrameDecoder {
  private stable = SILENCE
  private stableSince = 0
  private pending: number | null = null
  private pendingSince = 0
  private frame: number[] | null = null
  private readonly onCode: (code: string) => void

  constructor(onCode: (code: string) => void) {
    this.onCode = onCode
  }

  push(tone: number, now: number) {
    if (tone === this.stable) {
      this.pending = null
      return
    }
    if (tone !== this.pending) {
      this.pending = tone
      this.pendingSince = now
      return
    }
    if (now - this.pendingSince < DEBOUNCE_MS) return
    this.closeRun(this.stable, this.pendingSince - this.stableSince)
    this.stable = tone
    this.stableSince = this.pendingSince
    this.pending = null
  }

  private closeRun(tone: number, ms: number) {
    if (tone === START) {
      this.frame = ms >= 90 ? [] : null
      return
    }
    if (!this.frame) return
    if (tone === SILENCE) {
      if (ms > 300) this.frame = null
      return
    }
    if (ms < 40 || ms > 200) {
      this.frame = null
      return
    }
    this.frame.push(tone)
    if (this.frame.length === SYMBOLS) {
      const code = decode(this.frame)
      this.frame = null
      if (code) this.onCode(code)
    }
  }
}
