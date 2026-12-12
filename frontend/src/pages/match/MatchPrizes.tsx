import { Trophy } from 'lucide-react'
import { prizesApi } from '../../api/endpoints'
import { usePolling } from '../../hooks/usePolling'

/** Podium meczu z nagrodami (po rozliczeniu). Zwycięzca widzi swój kod vouchera. */
export function MatchPrizes({ matchId }: { matchId: number }) {
  const { data: prizes } = usePolling(() => prizesApi.match(matchId), 0, [matchId])
  if (!prizes || prizes.length === 0) return null
  const mine = prizes.filter((p) => p.mine)

  return (
    <section className="card prizes">
      <h3><Trophy size={18} className="icon" aria-hidden />Nagrody meczu</h3>
      {mine.map((p) => (
        <div key={`${p.mode}-${p.rank}`} className="prize-win">
          <span className="big">{p.emoji}</span>
          <div>
            <strong>Gratulacje! {p.rank}. miejsce w Lidze {p.mode === 'Stadium' ? 'Stadionowej' : 'Kanapowej'}</strong>
            <p>{p.title}</p>
            <code>{p.code}</code>
            <p className="muted small">Kod znajdziesz też w zakładce Nagrody, w sekcji Moje.</p>
          </div>
        </div>
      ))}
      <p className="muted small">Przy remisie punktowym wyżej jest ten, kto wcześniej zameldował się na mecz.</p>
      <div className="prize-cols">
        {(['Stadium', 'Couch'] as const).map((mode) => (
          <div key={mode}>
            <h4>{mode === 'Stadium' ? 'Stadion' : 'Kanapa'}</h4>
            <ol>
              {prizes.filter((p) => p.mode === mode).map((p) => (
                <li key={p.rank} className={p.mine ? 'mine' : ''}>
                  <span><span className={`place p${p.rank}`}>{p.rank}</span>{p.nick} · {p.points} pkt</span>
                  <span className="muted small">{p.emoji} {p.title}</span>
                </li>
              ))}
              {!prizes.some((p) => p.mode === mode) && <li className="muted small">Brak zameldowanych z punktami.</li>}
            </ol>
          </div>
        ))}
      </div>
    </section>
  )
}
