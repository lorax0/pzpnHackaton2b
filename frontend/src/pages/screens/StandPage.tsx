import { QRCodeSVG } from 'qrcode.react'
import { useCallback, useEffect, useState } from 'react'
import { standApi } from '../../api/endpoints'
import type { StandSession } from '../../api/types'
import { AvatarFigure } from '../../components/AvatarFigure'
import { AdminGate } from '../admin/AdminPage'

const STAND_NAME = 'Stand Orange AI · Brama 3'
const SCAN_MS = 6000

/** Ekran standu AI przy bramie: QR do parowania → skan sylwetki → podgląd awatara. */
export function StandPage() {
  return (
    <AdminGate>
      <Stand />
    </AdminGate>
  )
}

function Stand() {
  const [session, setSession] = useState<StandSession | null>(null)
  const [scanStart, setScanStart] = useState<number | null>(null)
  const [progress, setProgress] = useState(0)

  const fresh = useCallback(async () => {
    setScanStart(null)
    setProgress(0)
    setSession(await standApi.create(STAND_NAME))
  }, [])

  useEffect(() => {
    void fresh()
  }, [fresh])

  // Czekamy na sparowanie / odświeżamy wygasły kod.
  useEffect(() => {
    if (!session || session.state !== 'Waiting') return
    const t = setInterval(async () => {
      const s = await standApi.get(session.code)
      if (s.state === 'Expired') void fresh()
      else setSession(s)
    }, 1500)
    return () => clearInterval(t)
  }, [session, fresh])

  // Sparowano → po chwili startuje "skan".
  useEffect(() => {
    if (session?.state !== 'Paired' || scanStart) return
    const t = setTimeout(() => setScanStart(Date.now()), 2500)
    return () => clearTimeout(t)
  }, [session, scanStart])

  const pairedCode = session?.state === 'Paired' ? session.code : null
  useEffect(() => {
    if (!scanStart || !pairedCode) return
    const t = setInterval(async () => {
      const p = Math.min(1, (Date.now() - scanStart) / SCAN_MS)
      setProgress(p)
      if (p >= 1) {
        clearInterval(t)
        setSession(await standApi.complete(pairedCode))
      }
    }, 100)
    return () => clearInterval(t)
  }, [scanStart, pairedCode])

  // Po pokazaniu wyniku stand wraca do ekranu startowego.
  useEffect(() => {
    if (session?.state !== 'Completed') return
    const t = setTimeout(() => void fresh(), 12000)
    return () => clearTimeout(t)
  }, [session, fresh])

  if (!session) return null
  const url = `${location.origin}/awatar?stand=${session.code}`

  return (
    <div className="screen stand">
      <header><span className="orange-logo">orange</span> AI Stand · Karta Kibica</header>

      {session.state === 'Waiting' && (
        <div className="stand-body">
          <h1>Stwórz swojego cyfrowego kibica</h1>
          <p>Zeskanuj kod w aplikacji Karta Kibica i odbierz <strong>+300 XP</strong></p>
          <div className="qr big"><QRCodeSVG value={url} size={260} marginSize={2} /></div>
          <div className="big-code">{session.code}</div>
        </div>
      )}

      {session.state === 'Paired' && (
        <div className="stand-body">
          <h1>Cześć, {session.nick}! 👋</h1>
          <p>{scanStart ? 'Obracaj się powoli…' : 'Stań na znaczniku, 1,5 m od ekranu.'}</p>
          <div className="scanner">
            <svg viewBox="0 0 200 330" width="220" className="silhouette">
              <ellipse cx="100" cy="44" rx="24" ry="28" />
              <path d="M60 86 Q100 74 140 86 L130 196 H70 Z" />
              <rect x="76" y="196" width="18" height="100" rx="8" />
              <rect x="106" y="196" width="18" height="100" rx="8" />
              <path d="M60 92 L46 170 M140 92 L154 170" strokeWidth="14" strokeLinecap="round" />
            </svg>
            {scanStart && <div className="scan-line" style={{ top: `${(Math.sin(progress * Math.PI * 4) * 0.5 + 0.5) * 100}%` }} />}
          </div>
          <div className="countdown wide"><div style={{ width: `${progress * 100}%` }} /></div>
        </div>
      )}

      {session.state === 'Completed' && session.avatar && (
        <div className="stand-body">
          <h1>Gotowe, {session.nick}! 🎉</h1>
          <AvatarFigure avatar={session.avatar} size={240} celebrate />
          {session.awardedXp > 0 && <p className="xp-pop">+{session.awardedXp} XP</p>}
          <p>Twój awatar czeka w aplikacji — ubierz go w barwy kadry!</p>
        </div>
      )}
    </div>
  )
}
