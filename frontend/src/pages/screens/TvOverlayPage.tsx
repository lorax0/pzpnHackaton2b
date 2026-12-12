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
import { cn } from '../../lib/cn'
import { ProgressBar } from '../../components/ui'
import { Volume2, VolumeX } from 'lucide-react'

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
    <div className="relative min-h-dvh overflow-hidden bg-gradient-to-b from-[#1b5e20] via-[#2e7d32] to-[#1b5e20] text-[#f1f3f7]">
      <div className="absolute inset-0 grid place-items-center text-[2rem] tracking-[0.3em] text-white/20 uppercase">transmisja na żywo</div>
      <div className="absolute top-8 left-8 flex items-center overflow-hidden rounded-md bg-black/80 font-extrabold [&>span]:px-3 [&>span]:py-1.5">
        <span style={{ background: match.home.color }}>{match.home.shortName}</span>
        <strong className="px-3.5 py-1.5 text-[1.2rem]">{match.homeScore}–{match.awayScore}</strong>
        <span style={{ background: match.away.color }}>{match.away.shortName}</span>
        <em className="px-3 text-[0.75rem] text-accent not-italic">{statusLabel[match.status]}</em>
      </div>
      <QuestionBanner matchId={id} audience="tv" />
      {code && (
        <div className="absolute right-8 bottom-8 flex items-center gap-4 rounded-xl border-l-4 border-brand bg-black/85 p-4">
          <QRCodeSVG value={url} size={150} marginSize={2} className="rounded-md bg-white" />
          <div className="flex flex-col gap-0.5">
            <div>Oglądasz w domu? Zeskanuj albo wpisz kod:</div>
            <div className="font-mono text-2xl font-bold tracking-[0.12em]">{code.code}</div>
            <ProgressBar value={(100 * left) / code.periodSeconds} className="my-1.5 h-1.5 bg-white/20" barClassName="duration-1000 ease-linear" />
            <small>Kod zmieni się za {left} s</small>
            <button type="button" className={cn('mt-1.5 inline-flex cursor-pointer items-center gap-1.5 self-start rounded-lg px-3 py-1.5 text-[0.85rem] font-semibold', sound ? 'bg-ok text-white' : 'bg-white/10 text-white hover:bg-white/20')} onClick={toggleSound}>
              {sound ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
              {sound ? 'Znak dźwiękowy nadawany' : 'Włącz znak dźwiękowy'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
