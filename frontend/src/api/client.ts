const USER_KEY = 'kibic.userId'
const ADMIN_KEY = 'kibic.adminKey'

export const session = {
  get userId() {
    return localStorage.getItem(USER_KEY)
  },
  set userId(id: string | null) {
    if (id) localStorage.setItem(USER_KEY, id)
    else localStorage.removeItem(USER_KEY)
  },
  get adminKey() {
    return localStorage.getItem(ADMIN_KEY)
  },
  set adminKey(key: string | null) {
    if (key) localStorage.setItem(ADMIN_KEY, key)
    else localStorage.removeItem(ADMIN_KEY)
  },
}

export const ADMIN_KEY_INVALID = 'kibic:admin-key-invalid'

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Błąd sieci (brak zasięgu) — odróżniamy go od błędów zwróconych przez serwer. */
export class NetworkError extends Error {}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  if (init?.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (session.userId) headers.set('X-User-Id', session.userId)
  if (session.adminKey) headers.set('X-Admin-Key', session.adminKey)

  let res: Response
  try {
    res = await fetch(`/api${path}`, { ...init, headers })
  } catch {
    throw new NetworkError('Brak połączenia z serwerem.')
  }

  if (!res.ok) {
    // Zapamiętany klucz admina przestał pasować (np. zmieniony na serwerze) — zapominamy go, a bramka poprosi o nowy.
    if (res.status === 401 && headers.has('X-Admin-Key')) {
      session.adminKey = null
      window.dispatchEvent(new Event(ADMIN_KEY_INVALID))
    }
    const body = await res.json().catch(() => null)
    const msg = body?.errors ? Object.values(body.errors).flat().join(' ') : (body?.title ?? body?.detail)
    throw new ApiError(res.status, msg ?? `Błąd ${res.status}`)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export const post = <T>(path: string, body?: unknown) =>
  api<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })

export const put = <T>(path: string, body: unknown) => api<T>(path, { method: 'PUT', body: JSON.stringify(body) })

export const del = <T>(path: string) => api<T>(path, { method: 'DELETE' })
