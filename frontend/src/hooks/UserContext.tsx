import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { session } from '../api/client'
import { usersApi } from '../api/endpoints'
import type { User } from '../api/types'

interface UserState {
  user: User | null
  loading: boolean
  login: (nick: string) => Promise<void>
  logout: () => void
  refresh: () => Promise<void>
}

const Ctx = createContext<UserState | null>(null)

// Ostatnio znany profil — bez zasięgu (stadion!) kibic nie może zostać „wylogowany”.
const CACHE_KEY = 'kibic.user'
const cached = (): User | null => {
  try {
    const u = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as User | null
    return u && u.id === session.userId ? u : null
  } catch {
    return null
  }
}
const remember = (u: User | null) =>
  u ? localStorage.setItem(CACHE_KEY, JSON.stringify(u)) : localStorage.removeItem(CACHE_KEY)

export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(cached)
  const [loading, setLoading] = useState(() => !!session.userId && !cached())

  const refresh = useCallback(async () => {
    if (!session.userId) return
    try {
      const u = await usersApi.me()
      remember(u)
      setUser(u)
    } catch (e) {
      if ((e as { status?: number }).status === 401) {
        session.userId = null
        remember(null)
        setUser(null)
      }
      // Brak sieci: zostajemy przy zapamiętanym profilu.
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const login = useCallback(async (nick: string) => {
    const u = await usersApi.login(nick)
    session.userId = u.id
    remember(u)
    setUser(u)
  }, [])

  const logout = useCallback(() => {
    session.userId = null
    remember(null)
    setUser(null)
  }, [])

  return <Ctx.Provider value={{ user, loading, login, logout, refresh }}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useUser() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useUser poza UserProvider')
  return ctx
}
