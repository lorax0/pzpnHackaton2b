import { Gamepad2, Target, Ticket, Trophy } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useBranding } from '../hooks/useBranding'
import { useUser } from '../hooks/UserContext'
import { Button, Field, Input, Msg } from '../components/ui'
import { BrandMark } from '../components/Layout'
import { cn } from '../lib/cn'
import { cardClass } from '../lib/ui'

export function LoginPage() {
  const { login } = useUser()
  const { branding } = useBranding()
  const [nick, setNick] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(nick)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-[420px] flex-col justify-center px-5 pt-12 pb-8">
      <div className="mb-2.5 flex flex-col items-start gap-1.5">
        <div className="mb-2"><BrandMark name={branding.appName} size="lg" /></div>
        <h1 className="text-[1.7rem] font-bold tracking-tight">{branding.appName}</h1>
        <p className="text-muted">Karta meczowa kibica: typy na żywo, check-in na stadionie i rankingi ze znajomymi.</p>
      </div>
      <form className={cn(cardClass, 'p-5')} onSubmit={onSubmit}>
        <Field label="Twój nick">
          <Input value={nick} onChange={(e) => setNick(e.target.value)} placeholder="np. Biało-Czerwony" autoFocus />
        </Field>
        <Button type="submit" variant="primary" disabled={busy || nick.trim().length < 3}>Wchodzę na mecz</Button>
        {error && <Msg>{error}</Msg>}
      </form>
      <ul className="mt-4 grid gap-2 text-[0.88rem] text-ink-2">
        {points.map(([Icon, text]) => (
          <li key={text} className="flex items-center gap-2.5">
            <Icon size={16} className="shrink-0 text-brand" aria-hidden />
            {text}
          </li>
        ))}
      </ul>
      <p className="mt-6 text-[0.78rem] text-muted">Logujesz się samym nickiem — bez hasła i danych osobowych.</p>
    </div>
  )
}

const points = [
  [Ticket, 'Check-in na stadionie: mnożnik punktów x1.5'],
  [Target, 'Typy przed meczem, w przerwie i na żywo'],
  [Trophy, 'Rankingi meczu, sezonu i lig prywatnych'],
  [Gamepad2, 'Twój awatar w minigrze Główki'],
] as const
