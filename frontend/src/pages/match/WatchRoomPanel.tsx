import { Crown, Send, Sofa, UserPlus } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { roomsApi } from '../../api/endpoints'
import type { MatchDetails, RoomMessage, WatchRoom, WatchRoomSummary } from '../../api/types'
import { PixelFace } from '../../components/PixelFace'
import { usePolling } from '../../hooks/usePolling'
import { useUser } from '../../hooks/UserContext'

const REACTIONS = ['⚽', '🔥', '😱', '👏', '🇵🇱', '🤦']

/** Pokój kanapowy: znajomi oglądają mecz razem (każdy u siebie), czatują i porównują punkty. */
export function WatchRoomPanel({ match }: { match: MatchDetails }) {
  const { user } = useUser()
  const [params, setParams] = useSearchParams()
  const { data: rooms, reload } = usePolling(() => roomsApi.mine(match.id), 0, [match.id])
  const [name, setName] = useState(`Kanapa u ${user?.nick ?? 'mnie'}`)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)

  const selected = rooms?.find((r) => r.id === Number(params.get('pokoj'))) ?? rooms?.[0]
  if (!rooms) return null

  async function act(fn: () => Promise<WatchRoom>) {
    setError(null)
    try {
      const room = await fn()
      reload()
      setParams((p) => { p.set('pokoj', String(room.id)); return p }, { replace: true })
      setOpen(false)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const create = (e: FormEvent) => { e.preventDefault(); void act(() => roomsApi.create(match.id, name)) }
  const join = (e: FormEvent) => { e.preventDefault(); void act(() => roomsApi.join(code)) }

  return (
    <section className="card watch-room">
      <div className="room-head">
        <h3><Sofa size={18} className="icon" aria-hidden />Pokój kanapowy</h3>
        {rooms.length > 0 && <button className="ghost small" onClick={() => setOpen(!open)}>{open ? 'Zamknij' : '+ Pokój'}</button>}
      </div>
      {rooms.length > 1 && (
        <div className="segmented">
          {rooms.map((r) => (
            <button key={r.id} className={r.id === selected?.id ? 'active' : ''} onClick={() => setParams((p) => { p.set('pokoj', String(r.id)); return p }, { replace: true })}>
              {r.name}
            </button>
          ))}
        </div>
      )}
      {(rooms.length === 0 || open) && (
        <>
          {rooms.length === 0 && <p className="muted small">Oglądasz z kanapy? Załóż pokój dla znajomych — czat na żywo i wasze punkty z tego meczu obok siebie.</p>}
          <form className="row" onSubmit={create}>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Nazwa pokoju" aria-label="Nazwa pokoju" />
            <button className="primary" type="submit">Załóż</button>
          </form>
          <form className="row" onSubmit={join}>
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Kod od znajomego" maxLength={8} aria-label="Kod pokoju" />
            <button type="submit" disabled={code.trim().length < 6}>Dołącz</button>
          </form>
        </>
      )}
      {error && <p className="error">{error}</p>}
      {selected && <RoomChat key={selected.id} room={selected} onLeft={() => { setParams((p) => { p.delete('pokoj'); return p }, { replace: true }); reload() }} />}
    </section>
  )
}

function RoomChat({ room, onLeft }: { room: WatchRoomSummary; onLeft: () => void }) {
  const { user } = useUser()
  const [members, setMembers] = useState<WatchRoom['members']>([])
  const [messages, setMessages] = useState<RoomMessage[]>([])
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const lastId = useRef(0)
  const list = useRef<HTMLDivElement>(null)

  const merge = (incoming: RoomMessage[]) => {
    if (incoming.length === 0) return
    lastId.current = Math.max(lastId.current, ...incoming.map((m) => m.id))
    setMessages((old) => {
      const seen = new Set(old.map((m) => m.id))
      return [...old, ...incoming.filter((m) => !seen.has(m.id))].slice(-150)
    })
  }

  useEffect(() => {
    let stop = false
    const tick = async () => {
      try {
        const r = await roomsApi.get(room.id, lastId.current)
        if (stop) return
        setMembers(r.members)
        merge(r.messages)
      } catch {
        /* chwilowy brak zasięgu — spróbujemy za chwilę */
      }
    }
    void tick()
    const t = setInterval(tick, 2000)
    return () => { stop = true; clearInterval(t) }
  }, [room.id])

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' })
  }, [messages.length])

  async function send(body: string) {
    if (!body.trim()) return
    setError(null)
    try {
      merge([await roomsApi.send(room.id, body)])
      setText('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function invite() {
    const url = `${location.origin}/pokoj/${room.code}`
    const msg = `Oglądamy mecz razem w Karcie Kibica — wpadaj do pokoju „${room.name}”! Kod: ${room.code}`
    if (navigator.share) {
      try {
        await navigator.share({ title: room.name, text: msg, url })
        return
      } catch {
        /* anulowane — kopiujemy */
      }
    }
    await navigator.clipboard?.writeText(`${msg}\n${url}`).catch(() => {})
    setCopied(true)
  }

  async function leave() {
    if (!confirm('Wyjść z pokoju?')) return
    await roomsApi.leave(room.id).catch(() => {})
    onLeft()
  }

  return (
    <div className="room">
      <div className="room-members">
        {members.map((m, i) => (
          <div key={m.userId} className={`room-member${m.userId === user?.id ? ' me' : ''}`} title={m.checkedIn ? 'Zameldowany na mecz' : undefined}>
            <span className="place">{i + 1}</span>
            <PixelFace url={m.photoUrl} nick={m.nick} size={28} />
            <span className="nick">{m.nick}{m.isOwner && <Crown size={13} className="icon" aria-hidden />}</span>
            <span className="pts">{m.points} pkt</span>
          </div>
        ))}
      </div>
      <div className="room-messages" ref={list}>
        {messages.length === 0 && <p className="muted small center-text">Cisza przed meczem… napisz coś!</p>}
        {messages.map((m) => {
          const mine = m.userId === user?.id
          const big = [...m.text].length <= 2 && REACTIONS.includes(m.text)
          return (
            <div key={m.id} className={`msg${mine ? ' mine' : ''}${big ? ' big' : ''}`}>
              {!mine && <PixelFace url={m.photoUrl} nick={m.nick} size={24} />}
              <div>
                {!mine && <span className="who">{m.nick}</span>}
                <span className="text">{m.text}</span>
              </div>
            </div>
          )
        })}
      </div>
      <div className="reactions">
        {REACTIONS.map((r) => <button key={r} onClick={() => send(r)} aria-label={`Wyślij ${r}`}>{r}</button>)}
      </div>
      <form className="row" onSubmit={(e) => { e.preventDefault(); void send(text) }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Napisz do ekipy…" maxLength={200} aria-label="Wiadomość" />
        <button className="primary" type="submit" disabled={!text.trim()} aria-label="Wyślij"><Send size={17} className="icon" aria-hidden /></button>
      </form>
      {error && <p className="error small">{error}</p>}
      <div className="row room-actions">
        <button className="ghost small" onClick={invite}><UserPlus size={15} className="icon" aria-hidden />Zaproś · kod {room.code}</button>
        <button className="ghost small" onClick={leave}>Wyjdź</button>
      </div>
      {copied && <p className="muted small">Skopiowano zaproszenie do schowka.</p>}
    </div>
  )
}

export function JoinRoomPage() {
  const code = useParams().code ?? ''
  const navigate = useNavigate()
  const { data: invite, error } = usePolling(() => roomsApi.invite(code), 60000, [code])
  const [joinError, setJoinError] = useState<string | null>(null)

  async function join() {
    setJoinError(null)
    try {
      const room = await roomsApi.join(code)
      navigate(`/mecz/${room.matchId}?pokoj=${room.id}`, { replace: true })
    } catch (e) {
      setJoinError((e as Error).message)
    }
  }

  if (error) return <p className="error">Zaproszenie jest nieważne. <Link to="/">Przejdź do meczów</Link></p>
  if (!invite) return <p className="muted">Ładowanie…</p>
  return (
    <section className="card join-league">
      <span className="muted small">Zaproszenie do pokoju kanapowego</span>
      <h2>{invite.name}</h2>
      <p>{invite.matchTitle}</p>
      <p className="muted">Zaprasza: {invite.ownerNick} · w pokoju: {invite.memberCount}</p>
      {invite.alreadyMember ? (
        <Link to={`/mecz/${invite.matchId}?pokoj=${invite.roomId}`} className="button primary">Już tu jesteś — wejdź</Link>
      ) : invite.full ? (
        <p className="error">Pokój jest pełny.</p>
      ) : (
        <button className="primary" onClick={join}>Dołącz</button>
      )}
      {joinError && <p className="error">{joinError}</p>}
    </section>
  )
}
