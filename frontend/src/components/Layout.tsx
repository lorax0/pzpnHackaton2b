import { CalendarDays, Gamepad2, Gift, IdCard, ListOrdered } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { useBranding } from '../hooks/useBranding'
import { brandInitials } from '../lib/branding'
import { useUser } from '../hooks/UserContext'
import { flushQueue } from '../lib/offlineQueue'
import { InstallPrompt } from './InstallPrompt'
import { cn } from '../lib/cn'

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
    <div className="mx-auto min-h-dvh max-w-[560px] pb-20">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-white/90 px-4 py-2.5 pt-[max(0.65rem,env(safe-area-inset-top))] backdrop-blur-md backdrop-saturate-150">
        <BrandMark name={branding.appName} />
        {user && (
          <div className="flex gap-4 text-[0.72rem] text-muted">
            <span className="flex flex-col items-end leading-tight" title="Punkty rankingowe">
              <strong className="text-[0.95rem] text-ink tabular-nums">{user.xp}</strong>XP
            </span>
            <span className="flex flex-col items-end leading-tight" title="Waluta do wydania">
              <strong className="text-[0.95rem] text-accent-ink tabular-nums">{user.zety}</strong>Zety
            </span>
          </div>
        )}
      </header>
      {!online && <div className="border-b border-amber-200 bg-amber-50 p-2 text-center text-[0.84rem] text-amber-800">Brak zasięgu — typy zapiszemy i wyślemy później.</div>}
      <main className="px-4 pt-2 pb-4">
        <InstallPrompt />
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-10 flex justify-center border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
        {tabs.map(([to, Icon, label]) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => cn('flex max-w-[108px] flex-1 flex-col items-center gap-[3px] pt-2 pb-1.5 text-muted no-underline', isActive && 'text-brand')}
          >
            <Icon size={22} strokeWidth={1.8} aria-hidden />
            <span className="text-[0.7rem] font-semibold">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

const tabs = [
  ['/', CalendarDays, 'Mecze'],
  ['/gry', Gamepad2, 'Gry'],
  ['/ranking', ListOrdered, 'Ranking'],
  ['/sklep', Gift, 'Nagrody'],
  ['/profil', IdCard, 'Paszport'],
] as const

/** Znak marki: monogram w kolorze marki + nazwa aplikacji. */
export function BrandMark({ name, size = 'sm' }: { name: string; size?: 'sm' | 'lg' }) {
  return (
    <span className="flex min-w-0 items-center gap-2 font-bold tracking-tight">
      <span className={cn('grid shrink-0 place-items-center bg-brand font-extrabold text-white', size === 'lg' ? 'size-12 rounded-xl text-[1.05rem]' : 'size-[30px] rounded-lg text-[0.74rem]')}>
        {brandInitials(name)}
      </span>
      {size === 'sm' && <span className="truncate text-[0.98rem]">{name}</span>}
    </span>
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
