import { Gift, Target, Ticket, Trophy } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useBranding } from '../hooks/useBranding'
import { brandInitials } from '../lib/branding'
import { useUser } from '../hooks/UserContext'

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
    <div className="login">
      <div className="login-hero">
        <span className="brand-mark">{brandInitials(branding.appName)}</span>
        <h1>{branding.appName}</h1>
        <p>Oficjalna karta meczowa kibica: typy, check-in na stadionie, rankingi i nagrody.</p>
      </div>
      <form className="card" onSubmit={onSubmit}>
        <label htmlFor="nick">Twój nick</label>
        <input id="nick" value={nick} onChange={(e) => setNick(e.target.value)} placeholder="np. Biało-Czerwony" autoFocus />
        <button type="submit" className="primary" disabled={busy || nick.trim().length < 3}>Wchodzę na mecz</button>
        {error && <p className="error">{error}</p>}
      </form>
      <ul className="login-points">
        <li><Ticket size={16} className="icon" aria-hidden />Check-in na stadionie: mnożnik punktów x1.5</li>
        <li><Target size={16} className="icon" aria-hidden />Typy przed meczem, w przerwie i na żywo</li>
        <li><Trophy size={16} className="icon" aria-hidden />Rankingi meczu, sezonu i lig prywatnych</li>
        <li><Gift size={16} className="icon" aria-hidden />Nagrody od partnerów za zdobyte punkty</li>
      </ul>
      <p className="login-foot">Logujesz się samym nickiem — bez hasła i danych osobowych.</p>
    </div>
  )
}
