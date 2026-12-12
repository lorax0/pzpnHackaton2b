/*
 * Service worker Karty Kibica — działanie przy słabym zasięgu na stadionie.
 * - Pliki aplikacji (/assets/* z hashem w nazwie): cache-first, są niezmienne.
 * - Nawigacja (HTML): network-first z krótkim limitem czasu, potem powłoka z cache —
 *   aplikacja otworzy się nawet bez sieci, a typy trafią do kolejki offline.
 * - /api/*: nigdy nie cache'ujemy (dane na żywo, punkty, anty-cheat).
 */
const VERSION = 'kibic-v1'
const SHELL = ['/', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin || url.pathname.startsWith('/api/')) return

  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req))
    return
  }
  if (url.pathname.startsWith('/assets/') || SHELL.includes(url.pathname) || url.pathname.startsWith('/icon-')) {
    event.respondWith(cacheFirst(req))
  }
})

async function cacheFirst(req) {
  const cached = await caches.match(req)
  if (cached) return cached
  const res = await fetch(req)
  if (res.ok) (await caches.open(VERSION)).put(req, res.clone())
  return res
}

async function networkFirst(req) {
  try {
    const res = await Promise.race([
      fetch(req),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000)),
    ])
    if (res.ok) (await caches.open(VERSION)).put('/', res.clone())
    return res
  } catch {
    // Każda ścieżka SPA to ta sama powłoka index.html.
    return (await caches.match('/')) ?? Response.error()
  }
}
