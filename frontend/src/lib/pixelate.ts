/**
 * Zamiana zdjęcia z kamery na pixel-art — w całości w przeglądarce.
 * Na serwer wysyłamy tylko wynik (mały PNG), oryginalne zdjęcie nie opuszcza urządzenia.
 */

export type PixelStyle = 'retro' | 'kadra' | 'gameboy' | 'kolor'

export const pixelStyles: Record<PixelStyle, string> = {
  retro: '🕹️ Retro',
  kadra: '🇵🇱 Biało-czerwony',
  gameboy: '🟩 Game Boy',
  kolor: '🎨 Kolor',
}

type RGB = [number, number, number]

const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]

// Paleta PICO-8 — klasyczne 16 kolorów.
const RETRO = ['#000000', '#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8',
  '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8', '#ffccaa'].map(hex)
// Odcienie od ciemnego bordo do bieli — barwy kadry.
const KADRA = ['#1a0005', '#5c0010', '#a3001a', '#e30613', '#ff5a6a', '#ffb3bb', '#ffffff'].map(hex)
const GAMEBOY = ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'].map(hex)

export const PIXEL_GRID = 32
export const OUTPUT_SIZE = 256

/** Środkowy kwadrat klatki wideo (tam, gdzie owal na ekranie), opcjonalnie lustrzany. */
export function grabSquare(video: HTMLVideoElement, mirror: boolean, zoom = 0.62): HTMLCanvasElement {
  const side = Math.min(video.videoWidth, video.videoHeight) * zoom
  const sx = (video.videoWidth - side) / 2
  const sy = (video.videoHeight - side) / 2 - side * 0.06
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  if (mirror) {
    ctx.translate(128, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(video, sx, Math.max(0, sy), side, side, 0, 0, 128, 128)
  return c
}

/** Pikselizacja + auto-kontrast + kwantyzacja do palety. Rysuje wynik na `target` (OUTPUT_SIZE px). */
export function pixelate(source: HTMLCanvasElement, style: PixelStyle, target: HTMLCanvasElement) {
  const small = document.createElement('canvas')
  small.width = small.height = PIXEL_GRID
  const sctx = small.getContext('2d', { willReadFrequently: true })!
  sctx.imageSmoothingEnabled = true
  sctx.imageSmoothingQuality = 'high'
  sctx.drawImage(source, 0, 0, PIXEL_GRID, PIXEL_GRID)

  const img = sctx.getImageData(0, 0, PIXEL_GRID, PIXEL_GRID)
  const d = img.data

  // Auto-levels po jasności — twarz wyraźna nawet przy słabym świetle na trybunach.
  let lo = 255, hi = 0
  for (let i = 0; i < d.length; i += 4) {
    const l = luma(d[i], d[i + 1], d[i + 2])
    lo = Math.min(lo, l)
    hi = Math.max(hi, l)
  }
  const range = Math.max(30, hi - lo)

  for (let i = 0; i < d.length; i += 4) {
    let r = ((d[i] - lo) * 255) / range
    let g = ((d[i + 1] - lo) * 255) / range
    let b = ((d[i + 2] - lo) * 255) / range
    ;[r, g, b] = saturate(clamp(r), clamp(g), clamp(b), 1.25)

    let out: RGB
    switch (style) {
      case 'kadra':
        out = byLuma(KADRA, luma(r, g, b))
        break
      case 'gameboy':
        out = byLuma(GAMEBOY, luma(r, g, b))
        break
      case 'kolor':
        out = [step(r), step(g), step(b)]
        break
      default:
        out = nearest(RETRO, [r, g, b])
    }
    d[i] = out[0]
    d[i + 1] = out[1]
    d[i + 2] = out[2]
    d[i + 3] = 255
  }
  sctx.putImageData(img, 0, 0)

  target.width = target.height = OUTPUT_SIZE
  const tctx = target.getContext('2d')!
  tctx.imageSmoothingEnabled = false
  tctx.drawImage(small, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE)
}

export function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Nie udało się zapisać obrazka.'))), 'image/png'),
  )
}

const clamp = (v: number) => Math.max(0, Math.min(255, v))
const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b
const step = (v: number) => Math.round(v / 85) * 85

function saturate(r: number, g: number, b: number, k: number): RGB {
  const l = luma(r, g, b)
  return [clamp(l + (r - l) * k), clamp(l + (g - l) * k), clamp(l + (b - l) * k)]
}

function byLuma(palette: RGB[], l: number): RGB {
  return palette[Math.min(palette.length - 1, Math.floor((l / 256) * palette.length))]
}

function nearest(palette: RGB[], [r, g, b]: RGB): RGB {
  let best = palette[0]
  let bestD = Infinity
  for (const p of palette) {
    // Ważona odległość — lepiej oddaje odcienie skóry niż zwykła euklidesowa.
    const dr = r - p[0], dg = g - p[1], db = b - p[2]
    const dist = 2 * dr * dr + 4 * dg * dg + 3 * db * db
    if (dist < bestD) {
      bestD = dist
      best = p
    }
  }
  return best
}
