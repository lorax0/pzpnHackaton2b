import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { prizesApi, rewardsApi } from '../api/endpoints'
import type { Redemption, Reward } from '../api/types'
import { usePolling } from '../hooks/usePolling'
import { useUser } from '../hooks/UserContext'

type Tab = 'Stadium' | 'Couch' | 'Mine'
const tabs: Record<Tab, string> = { Stadium: '🏟️ Stadion', Couch: '🛋️ Kanapa', Mine: '🎁 Moje' }

/** Sklep nagród — wydajesz Zety, XP (i miejsce w rankingu) zostaje. */
export function ShopPage() {
  const { user, refresh } = useUser()
  const [tab, setTab] = useState<Tab>('Stadium')
  const { data: rewards, reload } = usePolling(rewardsApi.list, 0)
  const mine = usePolling(rewardsApi.mine, 0)
  const { data: prizes } = usePolling(prizesApi.mine, 0)
  const [result, setResult] = useState<Redemption | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<number | null>(null)

  async function redeem(r: Reward) {
    if (!confirm(`Wymienić ${r.cost} Zetów na „${r.name}”?`)) return
    setBusy(r.id)
    setError(null)
    try {
      setResult(await rewardsApi.redeem(r.id))
      void refresh()
      void reload()
      void mine.reload()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const zety = user?.zety ?? 0

  return (
    <>
      <h2>Sklep nagród</h2>
      <p className="muted small">Masz <strong className="gold">{zety} Zetów</strong>. Wydawanie Zetów nie obniża Twojego XP ani miejsca w rankingu.</p>
      <div className="tabs">
        {(Object.keys(tabs) as Tab[]).map((t) => (
          <button key={t} className={t === tab ? 'active' : ''} onClick={() => setTab(t)}>{tabs[t]}</button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}

      {result && (
        <section className="card voucher">
          <h3>{result.reward.emoji} {result.reward.name}</h3>
          <div className="qr-row">
            <div className="qr"><QRCodeSVG value={result.code} size={110} marginSize={2} /></div>
            <div>
              <p className="muted small">Twój kod{result.reward.category === 'Stadium' ? ' — pokaż go w punkcie na stadionie' : ''}:</p>
              <code className="big-code">{result.code}</code>
            </div>
          </div>
          <button className="ghost" onClick={() => setResult(null)}>Zamknij</button>
        </section>
      )}

      {tab !== 'Mine' && (
        <div className="rewards">
          {rewards?.filter((r) => r.category === tab).map((r) => {
            const missing = r.cost - zety
            const soldOut = r.stock !== null && r.stock <= 0
            return (
              <div key={r.id} className="reward">
                <span className="reward-emoji">{r.emoji}</span>
                <div className="reward-body">
                  <strong>{r.name}</strong>
                  <span className="muted small">{r.description}</span>
                  <span className="small">
                    {r.sponsor && <span className="sponsor">{r.sponsor}</span>}
                    {r.stock !== null && <span className="muted"> zostało: {r.stock}</span>}
                  </span>
                  {missing > 0 && <div className="xpbar"><div style={{ width: `${(100 * zety) / r.cost}%` }} /></div>}
                </div>
                <button className="primary" disabled={missing > 0 || soldOut || busy === r.id} onClick={() => redeem(r)}>
                  {soldOut ? 'Brak' : `${r.cost} Z`}
                </button>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'Mine' && (
        <ul className="history">
          {mine.data?.map((m) => (
            <li key={m.id}>
              <span>{m.reward.emoji} {m.reward.name}<br /><span className="muted small">{new Date(m.createdAt).toLocaleDateString('pl-PL')}</span></span>
              <code>{m.code}</code>
            </li>
          ))}
          {prizes?.map((p) => (
            <li key={`p-${p.matchId}-${p.mode}-${p.rank}`}>
              <span>{p.emoji} {p.title}<br /><span className="muted small">🏆 {p.rank}. miejsce · {p.matchTitle}</span></span>
              <code>{p.code}</code>
            </li>
          ))}
          {mine.data?.length === 0 && prizes?.length === 0 && <li className="muted">Nie masz jeszcze nagród.</li>}
        </ul>
      )}
    </>
  )
}
