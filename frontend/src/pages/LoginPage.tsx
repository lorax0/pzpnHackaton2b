import { useState, type FormEvent } from 'react'
import { useBranding } from '../hooks/useBranding'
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
        <div className="ball">{branding.logoEmoji}</div>
        <h1>{branding.appName}</h1>
        <p>Typuj wynik, strzelców i zawodnika meczu. Zbieraj XP i Zety — na stadionie liczą się podwójnie… no, półtora raza.</p>
      </div>
      <form className="card" onSubmit={onSubmit}>
        <label htmlFor="nick">Twój nick</label>
        <input id="nick" value={nick} onChange={(e) => setNick(e.target.value)} placeholder="np. Biało-Czerwony" autoFocus />
        <button type="submit" className="primary" disabled={busy || nick.trim().length < 3}>Wchodzę na mecz</button>
        {error && <p className="error">{error}</p>}
      </form>
    </div>
  )
}
