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

export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(!!session.userId)

  const refresh = useCallback(async () => {
    if (!session.userId) return
    try {
      setUser(await usersApi.me())
    } catch (e) {
      if ((e as { status?: number }).status === 401) {
        session.userId = null
        setUser(null)
      }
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
    setUser(u)
  }, [])

  const logout = useCallback(() => {
    session.userId = null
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
