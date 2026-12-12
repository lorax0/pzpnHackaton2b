import { NetworkError } from '../api/client'
import { cardApi } from '../api/endpoints'
import type { Card, SubmitPrediction } from '../api/types'

/**
 * Typy oddane bez zasięgu (stadion!) trafiają do localStorage z czasem oddania
 * i są wysyłane, gdy telefon złapie sieć. Serwer ocenia je wg clientCreatedAt.
 */
const KEY = 'kibic.offlinePredictions'

interface Queued {
  matchId: number
  request: SubmitPrediction
}

function read(): Queued[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

function write(items: Queued[]) {
  localStorage.setItem(KEY, JSON.stringify(items))
  window.dispatchEvent(new Event('kibic-queue'))
}

export function queuedFor(matchId: number) {
  return read().filter((q) => q.matchId === matchId)
}

/** Wysyła typ; bez sieci odkłada go do kolejki. Zwraca kartę albo null (zakolejkowano). */
export async function submitPrediction(matchId: number, request: SubmitPrediction): Promise<Card | null> {
  const withTime = { ...request, clientCreatedAt: request.clientCreatedAt ?? new Date().toISOString() }
  try {
    return await cardApi.predict(matchId, withTime)
  } catch (e) {
    if (!(e instanceof NetworkError)) throw e
    // Nowszy typ tego samego rodzaju zastępuje starszy.
    write([...read().filter((q) => !(q.matchId === matchId && q.request.type === request.type)), { matchId, request: withTime }])
    return null
  }
}

/** Próbuje wysłać zaległe typy. Błędy serwera (np. zamknięte okno) usuwają typ z kolejki. */
export async function flushQueue(): Promise<{ sent: number; rejected: string[] }> {
  const items = read()
  const left: Queued[] = []
  const rejected: string[] = []
  let sent = 0
  for (const item of items) {
    try {
      await cardApi.predict(item.matchId, item.request)
      sent++
    } catch (e) {
      if (e instanceof NetworkError) left.push(item)
      else rejected.push((e as Error).message)
    }
  }
  write(left)
  return { sent, rejected }
}
