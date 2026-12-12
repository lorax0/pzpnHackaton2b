import { useParams } from 'react-router'
import { matchesApi } from '../../api/endpoints'
import { AvatarFigure } from '../../components/AvatarFigure'
import { PixelFace } from '../../components/PixelFace'
import { Scoreboard } from '../../components/Scoreboard'
import { usePolling } from '../../hooks/usePolling'

/** Widok na telebim stadionowy: wynik + TOP 10 Ligi Stadionowej meczu. */
export function TelebimPage() {
  const id = Number(useParams().id)
  const { data: match } = usePolling(() => matchesApi.get(id), 5000, [id])
  const { data: board } = usePolling(() => matchesApi.leaderboard(id, 'Stadium', 10), 5000, [id])

  if (!match) return null
  return (
    <div className="screen telebim">
      <Scoreboard match={match} big />
      <h1>🏆 TOP 10 kibiców na trybunach</h1>
      {board && board.entries.some((e) => e.avatar || e.photoUrl) && (
        <div className="podium">
          {[1, 0, 2].map((i) => board.entries[i]).filter(Boolean).map((e) => (
            <div key={e.userId} className={`podium-place p${e.rank}`}>
              {e.avatar ? (
                <AvatarFigure avatar={e.avatar} photoUrl={e.photoUrl} size={e.rank === 1 ? 150 : 115} celebrate />
              ) : e.photoUrl ? (
                <PixelFace url={e.photoUrl} nick={e.nick} size={e.rank === 1 ? 120 : 90} />
              ) : (
                <div className="podium-empty">🙋</div>
              )}
              <strong>{e.nick}</strong>
              <div className="podium-step">{e.rank}</div>
            </div>
          ))}
        </div>
      )}
      <ol className="telebim-board">
        {board?.entries.map((e) => (
          <li key={e.userId} className={`r${e.rank}`}>
            <span className="rank">{e.rank}</span>
            <span className="nick"><PixelFace url={e.photoUrl} nick={e.nick} size={40} /> {e.nick}</span>
            <span className="pts">{e.points}</span>
          </li>
        ))}
        {board && board.entries.length === 0 && <li className="empty">Zamelduj się w aplikacji i typuj — Twoje imię może być tutaj!</li>}
      </ol>
      <footer>Karta Meczowa Kibica · punkty x1.5 na stadionie</footer>
    </div>
  )
}
