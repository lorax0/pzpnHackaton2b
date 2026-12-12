import { Headphones, Landmark, MapPin, Ticket, Tv } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cardApi } from '../../api/endpoints'
import type { Card, CheckInRequest, MatchDetails } from '../../api/types'
import { AudioCodeListener } from '../../lib/audioCode'
import { Button, Divider, IconTile, Input, Msg } from '../../components/ui'
import { cn } from '../../lib/cn'
import { cardClass } from '../../lib/ui'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

interface Props {
  match: MatchDetails
  card: Card
  onCard: (card: Card) => void
  /** Kod z zeskanowanego QR (?kod=...) — check-in odpala się sam. */
  scannedCode: string | null
}

export function CheckInPanel({ match, card, onCard, scannedCode }: Props) {
  const [code, setCode] = useState('')
  const [sector, setSector] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const autoDone = useRef(false)
  const closed = match.status === 'Finished' || match.status === 'Settled'

  async function checkIn(req: CheckInRequest) {
    setBusy(true)
    setMsg(null)
    try {
      const res = await cardApi.checkIn(match.id, { ...req, sector: sector || undefined })
      onCard(res.card)
      setMsg({
        ok: true,
        text: res.awardedXp > 0 ? `Check-in zaliczony! +${res.awardedXp} XP` : 'Jesteś już zameldowany.',
      })
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!scannedCode || autoDone.current || closed) return
    autoDone.current = true
    const method = scannedCode.toUpperCase().startsWith('STAD-') ? 'StadiumCode' : 'TvCode'
    void checkIn({ method, code: scannedCode })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scannedCode, closed])

  function gps() {
    if (!window.isSecureContext) {
      setMsg({ ok: false, text: 'Lokalizacja działa tylko przez HTTPS — wpisz kod z biletu albo zeskanuj QR przy bramie.' })
      return
    }
    if (!navigator.geolocation) {
      setMsg({ ok: false, text: 'Twoja przeglądarka nie udostępnia lokalizacji.' })
      return
    }
    setBusy(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => void checkIn({ method: 'Gps', lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {
        setBusy(false)
        setMsg({ ok: false, text: 'Nie udało się pobrać lokalizacji.' })
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  function submitCode() {
    const c = code.trim()
    if (!c) return
    void checkIn({ method: c.toUpperCase().startsWith('STAD-') ? 'StadiumCode' : 'TvCode', code: c })
  }

  const atStadium = card.checkedIn && card.mode === 'Stadium'

  return (
    <section className={cn(cardClass, atStadium && 'border-ok/40', card.checkedIn && !atStadium && 'border-info/30')}>
      {card.checkedIn ? (
        atStadium ? (
          <Status icon={Landmark} tone="ok" title={`Jesteś na stadionie${card.sector ? ` · sektor ${card.sector}` : ''}`}>Mnożnik punktów x1.5 aktywny</Status>
        ) : (
          <Status icon={Tv} tone="info" title="Oglądasz przed TV">Jesteś jednak na trybunach? Zamelduj się na stadionie i odbierz +100 XP.</Status>
        )
      ) : (
        <Status icon={Ticket} title="Zamelduj się na mecz">Stadion: +150 XP i mnożnik x1.5 · Przed TV: +50 XP</Status>
      )}

      {!atStadium && !closed && (
        <div className="flex flex-col gap-2">
          <Button variant="primary" icon={MapPin} disabled={busy} onClick={gps}>Jestem na stadionie</Button>
          <div className="flex gap-2">
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Kod z biletu lub z ekranu TV"
              autoCapitalize="characters"
            />
            <Button className="w-16 shrink-0" disabled={busy || !code.trim()} onClick={submitCode}>OK</Button>
          </div>
          <Input value={sector} onChange={(e) => setSector(e.target.value)} placeholder="Sektor (opcjonalnie, np. B12)" />
          {!card.checkedIn && <Divider>lub przed telewizorem</Divider>}
          {!card.checkedIn && <ListenButton disabled={busy} onCode={(c) => checkIn({ method: 'TvCode', code: c })} />}
        </div>
      )}
      {msg && <Msg ok={msg.ok}>{msg.text}</Msg>}
    </section>
  )
}

const LISTEN_SECONDS = 40

/** Check-in „kanapowy” z dźwięku transmisji: telefon słucha znaku nadawanego przez nakładkę TV. */
function ListenButton({ disabled, onCode }: { disabled: boolean; onCode: (code: string) => void }) {
  const [state, setState] = useState<'idle' | 'listening' | 'error' | 'timeout'>('idle')
  const [level, setLevel] = useState(0)
  const listener = useRef<AudioCodeListener | null>(null)

  useEffect(() => () => listener.current?.stop(), [])

  useEffect(() => {
    if (state !== 'listening') return
    const meter = setInterval(() => setLevel(listener.current?.level ?? 0), 100)
    const timeout = setTimeout(() => {
      listener.current?.stop()
      setState('timeout')
    }, LISTEN_SECONDS * 1000)
    return () => {
      clearInterval(meter)
      clearTimeout(timeout)
    }
  }, [state])

  async function listen() {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setState('error')
      return
    }
    const l = new AudioCodeListener((code) => {
      l.stop()
      setState('idle')
      onCode(code)
    })
    listener.current = l
    try {
      await l.start()
      setState('listening')
    } catch {
      setState('error')
    }
  }

  function stop() {
    listener.current?.stop()
    setState('idle')
  }

  if (state === 'listening') {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg bg-surface-2 p-3 text-center text-[0.88rem]">
        <div className="listen-wave" style={{ ['--level' as string]: level }}><span /><span /><span /><span /><span /></div>
        <span>Nasłuchuję transmisji… podgłośnij TV i trzymaj telefon blisko głośnika.</span>
        <Button variant="ghost" size="sm" onClick={stop}>Przerwij</Button>
      </div>
    )
  }
  return (
    <>
      <Button icon={Headphones} disabled={disabled} onClick={listen}>Rozpoznaj transmisję TV</Button>
      {state === 'error' && <Msg className="text-[0.84rem]">Brak dostępu do mikrofonu (wymaga HTTPS i zgody). Wpisz kod z ekranu TV.</Msg>}
      {state === 'timeout' && <Msg className="text-[0.84rem]">Nie usłyszałem znaku transmisji. Podgłośnij TV albo wpisz kod z ekranu.</Msg>}
    </>
  )
}

function Status({ icon, tone, title, children }: { icon: LucideIcon; tone?: 'ok' | 'info'; title: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <IconTile icon={icon} tone={tone} />
      <div className="flex flex-col gap-0.5">
        <strong className="font-semibold">{title}</strong>
        <span className="text-[0.85rem] text-muted">{children}</span>
      </div>
    </div>
  )
}
