import { ArrowLeft } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { leaguesApi, matchesApi } from '../api/endpoints'
import type { LeaderboardMode } from '../api/types'
import { LeaderboardTable, ModeTabs } from '../components/LeaderboardTable'
import { usePolling } from '../hooks/usePolling'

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

  if (error) return <p className="error">Nie ma takiej ligi albo do niej nie należysz. <Link to="/ranking">Wróć</Link></p>
  if (!league) return <p className="muted">Ładowanie…</p>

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
      <Link to="/ranking" className="back"><ArrowLeft size={16} className="icon" aria-hidden />Ranking</Link>
      <h2>{league.name}</h2>
      <p className="muted small">
        {fans(league.memberCount)} · założyciel: {league.ownerNick}
      </p>

      <section className="card invite">
        <div className="invite-code">
          <span className="muted small">Kod zaproszenia</span>
          <strong>{league.inviteCode}</strong>
        </div>
        <div className="row">
          <button className="primary" onClick={share}>Zaproś</button>
          <button onClick={() => setShowQr((v) => !v)}>{showQr ? 'Ukryj QR' : 'Pokaż QR'}</button>
        </div>
        {copied && <p className="success small">Skopiowano link z zaproszeniem.</p>}
        {showQr && (
          <div className="qr-box">
            <QRCodeSVG value={inviteUrl} size={200} marginSize={2} />
            <span className="muted small">Zeskanuj telefonem znajomego, żeby dołączyć</span>
          </div>
        )}
      </section>

      <ModeTabs mode={mode} onChange={setMode} />
      <select value={matchId ?? ''} onChange={(e) => setMatchId(e.target.value ? Number(e.target.value) : null)}>
        <option value="">Cały sezon</option>
        {played.map((m) => (
          <option key={m.id} value={m.id}>
            {m.home.shortName} {m.homeScore}:{m.awayScore} {m.away.shortName} — {new Date(m.kickoffAt).toLocaleDateString('pl-PL')}
          </option>
        ))}
      </select>
      <LeaderboardTable board={board ?? null} unit={mode === 'All' && !matchId ? 'XP' : 'pkt'} />

      <button className="ghost small" onClick={leave}>Opuść ligę</button>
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

  if (error) return <p className="error">Zaproszenie jest nieważne. <Link to="/ranking">Przejdź do rankingu</Link></p>
  if (!invite) return <p className="muted">Ładowanie…</p>

  return (
    <section className="card join-league">
      <span className="muted small">Zaproszenie do ligi prywatnej</span>
      <h2>{invite.name}</h2>
      <p className="muted">Założyciel: {invite.ownerNick} · {fans(invite.memberCount)}</p>
      {invite.alreadyMemberOf ? (
        <Link to={`/liga/${invite.alreadyMemberOf}`} className="button primary">Już tu jesteś — zobacz ranking</Link>
      ) : invite.full ? (
        <p className="error">Liga jest pełna.</p>
      ) : (
        <button className="primary" onClick={join}>Dołącz do ligi</button>
      )}
      {joinError && <p className="error">{joinError}</p>}
    </section>
  )
}

const fans = (n: number) => `${n} ${n === 1 ? 'kibic' : 'kibiców'}`
