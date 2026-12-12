import { Headphones, Landmark, MapPin, Ticket, Tv } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cardApi } from '../../api/endpoints'
import type { Card, CheckInRequest, MatchDetails } from '../../api/types'
import { AudioCodeListener } from '../../lib/audioCode'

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
    <section className={`card checkin ${atStadium ? 'stadium' : card.checkedIn ? 'couch' : ''}`}>
      {card.checkedIn ? (
        <div className="checkin-status">
          {atStadium ? (
            <>
              <span className="card-icon"><Landmark size={18} className="icon" aria-hidden /></span>
              <div>
                <strong>Jesteś na stadionie{card.sector ? ` · sektor ${card.sector}` : ''}</strong>
                <span>Mnożnik punktów x1.5 aktywny</span>
              </div>
            </>
          ) : (
            <>
              <span className="card-icon"><Tv size={18} className="icon" aria-hidden /></span>
              <div>
                <strong>Oglądasz przed TV</strong>
                <span>Jesteś jednak na trybunach? Zamelduj się na stadionie i odbierz +100 XP.</span>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="checkin-status">
          <span className="card-icon"><Ticket size={18} className="icon" aria-hidden /></span>
          <div>
            <strong>Zamelduj się na mecz</strong>
            <span>Stadion: +150 XP i mnożnik x1.5 · Przed TV: +50 XP</span>
          </div>
        </div>
      )}

      {!atStadium && !closed && (
        <div className="checkin-actions">
          <button className="primary" disabled={busy} onClick={gps}><MapPin size={18} className="icon" aria-hidden />Jestem na stadionie</button>
          <div className="row">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Kod z biletu lub z ekranu TV"
              autoCapitalize="characters"
            />
            <button disabled={busy || !code.trim()} onClick={submitCode}>OK</button>
          </div>
          <input value={sector} onChange={(e) => setSector(e.target.value)} placeholder="Sektor (opcjonalnie, np. B12)" />
          {!card.checkedIn && <div className="divider">lub przed telewizorem</div>}
          {!card.checkedIn && <ListenButton disabled={busy} onCode={(c) => checkIn({ method: 'TvCode', code: c })} />}
        </div>
      )}
      {msg && <p className={msg.ok ? 'success' : 'error'}>{msg.text}</p>}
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
      <div className="listen">
        <div className="listen-wave" style={{ ['--level' as string]: level }}><span /><span /><span /><span /><span /></div>
        <span>Nasłuchuję transmisji… podgłośnij TV i trzymaj telefon blisko głośnika.</span>
        <button className="ghost small" onClick={stop}>Przerwij</button>
      </div>
    )
  }
  return (
    <>
      <button disabled={disabled} onClick={listen}><Headphones size={18} className="icon" aria-hidden />Rozpoznaj transmisję TV</button>
      {state === 'error' && <p className="error small">Brak dostępu do mikrofonu (wymaga HTTPS i zgody). Wpisz kod z ekranu TV.</p>}
      {state === 'timeout' && <p className="error small">Nie usłyszałem znaku transmisji. Podgłośnij TV albo wpisz kod z ekranu.</p>}
    </>
  )
}
