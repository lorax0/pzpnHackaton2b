import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { adminApi, matchesApi } from '../../api/endpoints'
import { QuestionBanner } from '../../components/QuestionBanner'
import { useNow } from '../../hooks/useNow'
import { usePolling } from '../../hooks/usePolling'
import { AudioBeacon } from '../../lib/audioCode'
import { statusLabel } from '../../lib/format'
import { AdminGate } from '../admin/AdminPage'

/**
 * Symulacja nakładki w transmisji TV: belka z wynikiem + rotujący kod/QR do check-inu "kanapowego".
 * Kod żyje 90 s, więc zdjęcie wrzucone na grupę szybko przestaje działać.
 */
export function TvOverlayPage() {
  return (
    <AdminGate>
      <TvOverlay />
    </AdminGate>
  )
}

function TvOverlay() {
  const id = Number(useParams().id)
  const { data: match } = usePolling(() => matchesApi.get(id), 5000, [id])
  const { data: code, reload } = usePolling(() => adminApi.tvCode(id), 0, [id])
  const now = useNow()

  const left = code ? Math.max(0, Math.round((new Date(code.validUntil).getTime() - now) / 1000)) : 0
  useEffect(() => {
    if (code && left === 0) void reload()
  }, [code, left, reload])

  // Znak dźwiękowy: ten sam rotujący kod nadawany tonami ~15–19 kHz (włączany kliknięciem — wymóg przeglądarek).
  const beacon = useRef<AudioBeacon | null>(null)
  const [sound, setSound] = useState(false)
  useEffect(() => {
    if (!sound || !code) return
    beacon.current ??= new AudioBeacon()
    void beacon.current.start(code.code)
  }, [sound, code])
  useEffect(() => () => beacon.current?.stop(), [])
  const toggleSound = () => {
    if (sound) {
      beacon.current?.stop()
      beacon.current = null
    }
    setSound(!sound)
  }

  if (!match) return null
  const url = code ? `${location.origin}/mecz/${id}?kod=${code.code}` : ''

  return (
    <div className="screen tv">
      <div className="tv-pitch">📺 transmisja na żywo</div>
      <div className="tv-bug">
        <span style={{ background: match.home.color }}>{match.home.shortName}</span>
        <strong>{match.homeScore}–{match.awayScore}</strong>
        <span style={{ background: match.away.color }}>{match.away.shortName}</span>
        <em>{statusLabel[match.status]}</em>
      </div>
      <QuestionBanner matchId={id} audience="tv" />
      {code && (
        <div className="tv-code">
          <QRCodeSVG value={url} size={150} marginSize={2} />
          <div>
            <div>Oglądasz w domu? Zeskanuj albo wpisz kod:</div>
            <div className="big-code">{code.code}</div>
            <div className="countdown"><div style={{ width: `${(100 * left) / code.periodSeconds}%` }} /></div>
            <small>Kod zmieni się za {left} s</small>
            <button className={`tv-sound${sound ? ' on' : ''}`} onClick={toggleSound}>
              {sound ? '🔊 Znak dźwiękowy nadawany' : '🔇 Włącz znak dźwiękowy'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
