import { Gamepad2, Monitor, ScanFace, Trophy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { arenaApi } from '../api/endpoints'
import type { StandArena } from '../api/types'
import { AvatarFigure } from '../components/AvatarFigure'
import { BackLink, ButtonLink, Card, CardTitle, Msg, Muted, PageTitle } from '../components/ui'
import { useUser } from '../hooks/UserContext'

const SIDES = {
  1: { label: 'Gracz 1', side: 'lewa połowa ekranu', where: 'lewej połowie ekranu', color: '#dc143c', keys: 'A / D ruch · W skok · S albo spacja strzał · pad 1' },
  2: { label: 'Gracz 2', side: 'prawa połowa ekranu', where: 'prawej połowie ekranu', color: '#1f6feb', keys: '← / → ruch · ↑ skok · ↓ albo Enter strzał · pad 2' },
} as const

/** Telefon kibica w arenie na standzie: dołącza kodem z ekranu i śledzi mecz rozgrywany na standzie. */
export function ArenaPage() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const { user, refresh } = useUser()
  const [arena, setArena] = useState<StandArena | null>(null)
  const [error, setError] = useState<string | null>(null)
  const refreshed = useRef<string | null>(null)

  useEffect(() => {
    let cancelled = false
    arenaApi.join(code)
      .then((a) => {
        if (cancelled) return
        setError(null)
        setArena(a)
      })
      .catch(async (e) => {
        if (cancelled) return
        setError((e as Error).message)
        try {
          setArena(await arenaApi.get(code))
        } catch {
          /* nieznany kod — zostaje komunikat */
        }
      })
    return () => {
      cancelled = true
    }
  }, [code])

  useEffect(() => {
    if (!arena) return
    const t = setInterval(async () => {
      try {
        const a = await arenaApi.get(code)
        setArena(a)
        // Rewanż na standzie: przechodzimy na nowy kod (jesteśmy w nim już zapisani).
        if (a.nextCode && a.mySlot) navigate(`/arena/${a.nextCode}`, { replace: true })
      } catch {
        /* chwilowy brak sieci */
      }
    }, 1500)
    return () => clearInterval(t)
  }, [arena, code, navigate])

  // Po meczu odświeżamy XP w nagłówku (raz na mecz).
  useEffect(() => {
    if (arena?.state === 'Finished' && refreshed.current !== arena.code) {
      refreshed.current = arena.code
      void refresh()
    }
  }, [arena, refresh])

  const me = arena?.players.find((p) => p.slot === arena.mySlot) ?? null
  const side = arena?.mySlot ? SIDES[arena.mySlot] : null
  const rival = arena?.players.find((p) => p.slot !== arena.mySlot) ?? null

  return (
    <>
      <BackLink to="/gry?gra=glowki">Gry</BackLink>
      <PageTitle sub={arena?.standName ?? 'Stand Orange AI'}>Arena na standzie</PageTitle>
      {error && !arena?.mySlot && <Msg>{error}</Msg>}

      {arena && me && side && (
        <Card className="items-center text-center">
          <span className="rounded-full px-3 py-1 text-[0.8rem] font-semibold text-white" style={{ background: side.color }}>
            {side.label} · {side.side}
          </span>
          {me.avatar ? (
            <AvatarFigure avatar={me.avatar} photoUrl={me.photoUrl} size={150} celebrate={arena.state === 'Finished' && won(arena) === true} />
          ) : (
            <div className="grid size-32 place-items-center rounded-2xl bg-surface-2 text-muted"><ScanFace size={48} aria-hidden /></div>
          )}
          <strong className="text-[1.1rem]">{me.nick}</strong>
          {!me.avatar && (
            <>
              <Muted>Nie masz jeszcze sylwetki ze skanu — zagrasz domyślną postacią.</Muted>
              <ButtonLink to="/awatar" icon={ScanFace} size="sm">Zeskanuj sylwetkę na standzie</ButtonLink>
            </>
          )}
        </Card>
      )}

      {arena && me && (
        <Card>
          {arena.state === 'Lobby' && (
            <>
              <CardTitle icon={Monitor}>{rival ? `Grasz z: ${rival.nick}` : 'Czekamy na drugiego gracza'}</CardTitle>
              <Muted>
                {rival
                  ? 'Gotowe! Naciśnijcie „Start meczu” na ekranie standu.'
                  : 'Kumpel skanuje ten sam kod ze standu — albo stand doda gościa.'}
              </Muted>
            </>
          )}
          {arena.state === 'Playing' && (
            <>
              <CardTitle icon={Monitor}>Gramy! Patrz na ekran standu</CardTitle>
              <Muted>Mecz trwa {arena.durationSeconds} s. Wynik pojawi się tutaj zaraz po końcowym gwizdku.</Muted>
            </>
          )}
          {arena.state === 'Finished' && (
            <>
              <CardTitle icon={Trophy}>{won(arena) === true ? 'Wygrana!' : won(arena) === false ? 'Porażka' : 'Remis'}</CardTitle>
              <div className="text-center text-[2.4rem] font-black tabular-nums">
                {arena.score1} : {arena.score2}
              </div>
              <p className="text-center font-semibold text-accent-ink">
                {me.points > 0 ? `+${me.points} XP` : 'Dzienny limit nagradzanych meczów areny osiągnięty — graj dla chwały!'}
              </p>
              <Muted className="text-center">Rewanż? Kliknijcie go na standzie — telefon przejdzie dalej sam.</Muted>
            </>
          )}
          {arena.state === 'Expired' && <Muted>Lobby wygasło. Zeskanuj nowy kod z ekranu standu.</Muted>}
        </Card>
      )}

      {side && (
        <Card>
          <CardTitle icon={Gamepad2}>Twoje sterowanie</CardTitle>
          <Muted>Przyciski dotykowe na {side.where} standu albo: {side.keys}.</Muted>
        </Card>
      )}

      {user && !arena && !error && <Muted>Dołączam do areny…</Muted>}
    </>
  )
}

function won(a: StandArena): boolean | null {
  if (a.score1 == null || a.score2 == null || a.score1 === a.score2) return null
  return a.mySlot === 1 ? a.score1 > a.score2 : a.score2 > a.score1
}
