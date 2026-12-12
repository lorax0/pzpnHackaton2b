import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { useBranding } from '../hooks/useBranding'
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
        <span className="brand">{branding.logoEmoji} {branding.appName}</span>
        {user && (
          <span className="wallet">
            <span title="Punkty rankingowe">{user.xp} XP</span>
            <span title="Waluta do wydania" className="zety">{user.zety} Z</span>
          </span>
        )}
      </header>
      {!online && <div className="offline">Brak zasięgu — typy zapiszemy i wyślemy później.</div>}
      <main className="content">
        <InstallPrompt />
        <Outlet />
      </main>
      <nav className="tabbar">
        <NavLink to="/" end>🏟️<span>Mecze</span></NavLink>
        <NavLink to="/gry">🧠<span>Gry</span></NavLink>
        <NavLink to="/ranking">🏆<span>Ranking</span></NavLink>
        <NavLink to="/sklep">🎁<span>Nagrody</span></NavLink>
        <NavLink to="/profil">🪪<span>Paszport</span></NavLink>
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
