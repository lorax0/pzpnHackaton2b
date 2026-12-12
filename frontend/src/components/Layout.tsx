import { CalendarDays, Gamepad2, Gift, IdCard, ListOrdered } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { useBranding } from '../hooks/useBranding'
import { brandInitials } from '../lib/branding'
import { useUser } from '../hooks/UserContext'
import { flushQueue } from '../lib/offlineQueue'
import { InstallPrompt } from './InstallPrompt'

export function Layout() {
  const { user, refresh } = useUser()
  const { branding } = useBranding()
  const online = useOnline()

  useEffect(() => {
    if (!online) return
    void flushQueue().then(({ sent }) => {
      if (sent > 0) void refresh()
    })
  }, [online, refresh])

  return (
    <div className="shell">
      <header className="topbar">
        <span className="brand"><span className="brand-mark">{brandInitials(branding.appName)}</span><span className="brand-name">{branding.appName}</span></span>
        {user && (
          <span className="wallet">
            <span title="Punkty rankingowe"><strong>{user.xp}</strong>XP</span>
            <span title="Waluta do wydania" className="zety"><strong>{user.zety}</strong>Zety</span>
          </span>
        )}
      </header>
      {!online && <div className="offline">Brak zasięgu — typy zapiszemy i wyślemy później.</div>}
      <main className="content">
        <InstallPrompt />
        <Outlet />
      </main>
      <nav className="tabbar">
        <NavLink to="/" end><CalendarDays size={22} strokeWidth={1.8} aria-hidden /><span>Mecze</span></NavLink>
        <NavLink to="/gry"><Gamepad2 size={22} strokeWidth={1.8} aria-hidden /><span>Gry</span></NavLink>
        <NavLink to="/ranking"><ListOrdered size={22} strokeWidth={1.8} aria-hidden /><span>Ranking</span></NavLink>
        <NavLink to="/sklep"><Gift size={22} strokeWidth={1.8} aria-hidden /><span>Nagrody</span></NavLink>
        <NavLink to="/profil"><IdCard size={22} strokeWidth={1.8} aria-hidden /><span>Paszport</span></NavLink>
      </nav>
    </div>
  )
}

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}
