import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { leaguesApi, matchesApi } from '../api/endpoints'
import type { LeaderboardMode } from '../api/types'
import { LeaderboardTable, ModeTabs } from '../components/LeaderboardTable'
import { usePolling } from '../hooks/usePolling'
import { BackLink, Button, ButtonLink, Card, Msg, Muted, PageTitle, SectionTitle, Select } from '../components/ui'
import { QrCode, UserPlus } from 'lucide-react'

/** Liga prywatna: ranking znajomych (sezon albo konkretny mecz) + zaproszenie kodem/QR/linkiem. */
export function LeaguePage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const [mode, setMode] = useState<LeaderboardMode>('All')
  const [matchId, setMatchId] = useState<number | null>(null)
  const [showQr, setShowQr] = useState(false)
  const [copied, setCopied] = useState(false)

  const { data: league, error } = usePolling(() => leaguesApi.get(id), 15000, [id])
  const { data: matches } = usePolling(() => matchesApi.list(), 60000, [])
  const { data: board } = usePolling(() => leaguesApi.leaderboard(id, mode, matchId), 15000, [id, mode, matchId])

  if (error) return <Msg>Nie ma takiej ligi albo do niej nie należysz. <Link to="/ranking">Wróć</Link></Msg>
  if (!league) return <Muted className="text-[0.92rem]">Ładowanie…</Muted>

  const inviteUrl = `${location.origin}/liga/dolacz/${league.inviteCode}`
  const played = (matches ?? []).filter((m) => m.status !== 'Scheduled')

  async function share() {
    const text = `Dołącz do mojej ligi „${league!.name}” w Karcie Kibica! Kod: ${league!.inviteCode}`
    if (navigator.share) {
      try {
        await navigator.share({ title: league!.name, text, url: inviteUrl })
        return
      } catch {
        /* anulowane — kopiujemy */
      }
    }
    await navigator.clipboard?.writeText(`${text}\n${inviteUrl}`).catch(() => {})
    setCopied(true)
  }

  async function leave() {
    if (!confirm(league!.isOwner && league!.memberCount > 1
      ? 'Opuścić ligę? Założycielem zostanie najdłużej grający członek.'
      : 'Opuścić ligę?')) return
    await leaguesApi.leave(id)
    navigate('/ranking')
  }

  return (
    <>
      <BackLink to="/ranking">Ranking</BackLink>
      <PageTitle sub={`${fans(league.memberCount)} · założyciel: ${league.ownerNick}`}>{league.name}</PageTitle>

      <Card>
        <div className="flex flex-col items-center">
          <span className="text-[0.84rem] text-muted">Kod zaproszenia</span>
          <strong className="font-mono text-[1.8rem] tracking-[0.3em]">{league.inviteCode}</strong>
        </div>
        <div className="flex gap-2">
          <Button variant="primary" icon={UserPlus} onClick={share}>Zaproś</Button>
          <Button icon={QrCode} onClick={() => setShowQr((v) => !v)}>{showQr ? 'Ukryj QR' : 'Pokaż QR'}</Button>
        </div>
        {copied && <Msg ok className="text-[0.84rem]">Skopiowano link z zaproszeniem.</Msg>}
        {showQr && (
          <div className="flex flex-col items-center gap-1.5 rounded-xl border border-line bg-white p-3">
            <QRCodeSVG value={inviteUrl} size={200} marginSize={2} />
            <span className="text-[0.84rem] text-muted">Zeskanuj telefonem znajomego, żeby dołączyć</span>
          </div>
        )}
      </Card>

      <ModeTabs mode={mode} onChange={setMode} />
      <Select className="mb-2.5" value={matchId ?? ''} onChange={(e) => setMatchId(e.target.value ? Number(e.target.value) : null)}>
        <option value="">Cały sezon</option>
        {played.map((m) => (
          <option key={m.id} value={m.id}>
            {m.home.shortName} {m.homeScore}:{m.awayScore} {m.away.shortName} — {new Date(m.kickoffAt).toLocaleDateString('pl-PL')}
          </option>
        ))}
      </Select>
      <LeaderboardTable board={board ?? null} unit={mode === 'All' && !matchId ? 'XP' : 'pkt'} />

      <Button variant="ghost" size="sm" className="mt-4" onClick={leave}>Opuść ligę</Button>
    </>
  )
}

/** Wejście z linku/QR zaproszenia: podgląd ligi i dołączenie jednym kliknięciem. */
export function JoinLeaguePage() {
  const code = useParams().code ?? ''
  const navigate = useNavigate()
  const { data: invite, error } = usePolling(() => leaguesApi.invite(code), 60000, [code])
  const [joinError, setJoinError] = useState<string | null>(null)

  async function join() {
    setJoinError(null)
    try {
      const league = await leaguesApi.join(code)
      navigate(`/liga/${league.id}`, { replace: true })
    } catch (e) {
      setJoinError((e as Error).message)
    }
  }

  if (error) return <Msg>Zaproszenie jest nieważne. <Link to="/ranking">Przejdź do rankingu</Link></Msg>
  if (!invite) return <Muted className="text-[0.92rem]">Ładowanie…</Muted>

  return (
    <Card className="mt-8 items-center text-center">
      <span className="text-[0.84rem] text-muted">Zaproszenie do ligi prywatnej</span>
      <SectionTitle>{invite.name}</SectionTitle>
      <Muted className="text-[0.92rem]">Założyciel: {invite.ownerNick} · {fans(invite.memberCount)}</Muted>
      {invite.alreadyMemberOf ? (
        <ButtonLink variant="primary" to={`/liga/${invite.alreadyMemberOf}`}>Już tu jesteś — zobacz ranking</ButtonLink>
      ) : invite.full ? (
        <Msg>Liga jest pełna.</Msg>
      ) : (
        <Button variant="primary" onClick={join}>Dołącz do ligi</Button>
      )}
      {joinError && <Msg>{joinError}</Msg>}
    </Card>
  )
}

const fans = (n: number) => `${n} ${n === 1 ? 'kibic' : 'kibiców'}`
