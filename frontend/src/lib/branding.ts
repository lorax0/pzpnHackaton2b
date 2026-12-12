/** White-label: marka aplikacji (nazwa, logo, kolory, hashtag) z serwera, z cache dla PWA i bez „mignięcia”. */
export interface Branding {
  appName: string
  logoEmoji: string
  primaryColor: string
  accentColor: string
  hashtag: string
  sponsor: string | null
}

export const DEFAULT_BRANDING: Branding = {
  appName: 'Karta Kibica',
  logoEmoji: '⚽',
  primaryColor: '#e30613',
  accentColor: '#f5c542',
  hashtag: '#12Zawodnik',
  sponsor: null,
}

const KEY = 'kibic.branding'
let current: Branding = load()

function load(): Branding {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...DEFAULT_BRANDING, ...JSON.parse(raw) } : DEFAULT_BRANDING
  } catch {
    return DEFAULT_BRANDING
  }
}

/** Dla kodu poza Reactem (np. rysowanie klipów na canvasie). */
export const getBranding = () => current

export function applyBranding(b: Branding) {
  current = b
  localStorage.setItem(KEY, JSON.stringify(b))
  const root = document.documentElement.style
  root.setProperty('--red', b.primaryColor)
  root.setProperty('--red-dark', shade(b.primaryColor, -0.25))
  root.setProperty('--gold', b.accentColor)
  document.title = b.appName
}

/** Monogram marki do znaku w nagłówku, np. „Karta Kibica” → „KK”. */
export function brandInitials(name: string) {
  const words = name.split(/\s+/).filter((w) => /^\p{L}/u.test(w))
  return (words.length > 1 ? words.slice(0, 2).map((w) => w[0]) : [...(words[0] ?? name).slice(0, 2)]).join('').toUpperCase()
}

/** Przyciemnia/rozjaśnia kolor #rrggbb o ułamek (−1..1). */
export function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16)
  const ch = (v: number) => Math.round(Math.max(0, Math.min(255, amount < 0 ? v * (1 + amount) : v + (255 - v) * amount)))
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(ch)
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}
