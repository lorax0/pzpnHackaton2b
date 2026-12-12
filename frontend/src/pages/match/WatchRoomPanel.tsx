import { Crown, Plus, Send, Sofa, UserPlus } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { roomsApi } from '../../api/endpoints'
import type { MatchDetails, RoomMessage, WatchRoom, WatchRoomSummary } from '../../api/types'
import { PixelFace } from '../../components/PixelFace'
import { usePolling } from '../../hooks/usePolling'
import { useUser } from '../../hooks/UserContext'
import { Button, ButtonLink, Card, CardTitle, Input, Msg, Muted, Option, SectionTitle } from '../../components/ui'
import { cn } from '../../lib/cn'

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
    <Card>
      <CardTitle icon={Sofa} tone="info" action={rooms.length > 0 && <Button variant="ghost" size="sm" icon={open ? undefined : Plus} onClick={() => setOpen(!open)}>{open ? 'Zamknij' : 'Pokój'}</Button>}>
        Pokój kanapowy
      </CardTitle>
      {rooms.length > 1 && (
        <div className="flex gap-1.5">
          {rooms.map((r) => (
            <Option key={r.id} active={r.id === selected?.id} onClick={() => setParams((p) => { p.set('pokoj', String(r.id)); return p }, { replace: true })}>
              {r.name}
            </Option>
          ))}
        </div>
      )}
      {(rooms.length === 0 || open) && (
        <>
          {rooms.length === 0 && <Muted>Oglądasz z kanapy? Załóż pokój dla znajomych — czat na żywo i wasze punkty z tego meczu obok siebie.</Muted>}
          <form className="flex gap-2" onSubmit={create}>
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Nazwa pokoju" aria-label="Nazwa pokoju" />
            <Button variant="primary" type="submit" className="w-auto shrink-0 px-4">Załóż</Button>
          </form>
          <form className="flex gap-2" onSubmit={join}>
            <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Kod od znajomego" maxLength={8} aria-label="Kod pokoju" />
            <Button type="submit" className="w-auto shrink-0 px-4" disabled={code.trim().length < 6}>Dołącz</Button>
          </form>
        </>
      )}
      {error && <Msg>{error}</Msg>}
      {selected && <RoomChat key={selected.id} room={selected} onLeft={() => { setParams((p) => { p.delete('pokoj'); return p }, { replace: true }); reload() }} />}
    </Card>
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
    <div className="flex flex-col gap-2">
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {members.map((m, i) => (
          <div key={m.userId} className={cn('flex shrink-0 items-center gap-1.5 rounded-full bg-surface-2 py-1 pr-2.5 pl-1 text-[0.8rem]', m.userId === user?.id && 'shadow-[inset_0_0_0_1px_var(--red)]')} title={m.checkedIn ? 'Zameldowany na mecz' : undefined}>
            <span className="min-w-[1ch] pl-1 font-bold text-muted">{i + 1}</span>
            <PixelFace url={m.photoUrl} nick={m.nick} size={28} />
            <span className="flex items-center gap-1 font-semibold">{m.nick}{m.isOwner && <Crown size={13} className="text-accent-ink" aria-hidden />}</span>
            <span className="font-bold text-accent-ink tabular-nums">{m.points} pkt</span>
          </div>
        ))}
      </div>
      <div className="flex h-[260px] flex-col gap-1.5 overflow-y-auto rounded-lg border border-line bg-surface-2 p-2.5" ref={list}>
        {messages.length === 0 && <Muted className="text-center">Cisza przed meczem… napisz coś!</Muted>}
        {messages.map((m) => {
          const mine = m.userId === user?.id
          const big = [...m.text].length <= 2 && REACTIONS.includes(m.text)
          return (
            <div key={m.id} className={cn('flex max-w-[85%] items-end gap-1.5', mine && 'self-end')}>
              {!mine && <PixelFace url={m.photoUrl} nick={m.nick} size={24} />}
              <div className={cn('flex flex-col px-2.5 py-1.5', big ? 'p-0' : mine ? 'rounded-[14px_14px_4px_14px] bg-brand text-white' : 'rounded-[14px_14px_14px_4px] border border-line bg-surface')}>
                {!mine && !big && <span className="text-[0.7rem] font-semibold text-muted">{m.nick}</span>}
                <span className={cn('text-[0.92rem] [overflow-wrap:anywhere]', big && 'text-[2rem] leading-tight')}>{m.text}</span>
              </div>
            </div>
          )
        })}
      </div>
      <div className="flex gap-1">
        {REACTIONS.map((r) => <Button key={r} className="min-h-9 flex-1 px-0 text-[1.15rem]" onClick={() => send(r)} aria-label={`Wyślij ${r}`}>{r}</Button>)}
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void send(text) }}>
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Napisz do ekipy…" maxLength={200} aria-label="Wiadomość" />
        <Button variant="primary" type="submit" size="icon" className="shrink-0" disabled={!text.trim()} aria-label="Wyślij"><Send size={17} aria-hidden /></Button>
      </form>
      {error && <Msg className="text-[0.84rem]">{error}</Msg>}
      <div className="flex justify-between gap-2">
        <Button variant="ghost" size="sm" icon={UserPlus} onClick={invite}>Zaproś · kod {room.code}</Button>
        <Button variant="ghost" size="sm" onClick={leave}>Wyjdź</Button>
      </div>
      {copied && <Muted>Skopiowano zaproszenie do schowka.</Muted>}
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

  if (error) return <Msg>Zaproszenie jest nieważne. <Link to="/">Przejdź do meczów</Link></Msg>
  if (!invite) return <Muted className="text-[0.92rem]">Ładowanie…</Muted>
  return (
    <Card className="mt-8 items-center text-center">
      <span className="text-[0.84rem] text-muted">Zaproszenie do pokoju kanapowego</span>
      <SectionTitle>{invite.name}</SectionTitle>
      <p>{invite.matchTitle}</p>
      <Muted className="text-[0.92rem]">Zaprasza: {invite.ownerNick} · w pokoju: {invite.memberCount}</Muted>
      {invite.alreadyMember ? (
        <ButtonLink variant="primary" to={`/mecz/${invite.matchId}?pokoj=${invite.roomId}`}>Już tu jesteś — wejdź</ButtonLink>
      ) : invite.full ? (
        <Msg>Pokój jest pełny.</Msg>
      ) : (
        <Button variant="primary" onClick={join}>Dołącz</Button>
      )}
      {joinError && <Msg>{joinError}</Msg>}
    </Card>
  )
}
