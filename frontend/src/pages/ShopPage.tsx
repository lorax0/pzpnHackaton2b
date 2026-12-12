import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { prizesApi, rewardsApi } from '../api/endpoints'
import type { Redemption, Reward } from '../api/types'
import { usePolling } from '../hooks/usePolling'
import { useUser } from '../hooks/UserContext'
import { Button, Card, CardTitle, Msg, Muted, PageTitle, Pill, ProgressBar, TabBar, TabButton } from '../components/ui'
import { listClass } from '../lib/ui'

type Tab = 'Stadium' | 'Couch' | 'Mine'
const tabs: Record<Tab, string> = { Stadium: 'Stadion', Couch: 'Kanapa', Mine: 'Moje' }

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
      <PageTitle sub={<>Masz <strong className="text-accent-ink">{zety} Zetów</strong>. Wydawanie Zetów nie obniża Twojego XP ani miejsca w rankingu.</>}>Sklep nagród</PageTitle>
      <TabBar>
        {(Object.keys(tabs) as Tab[]).map((t) => (
          <TabButton key={t} active={t === tab} onClick={() => setTab(t)}>{tabs[t]}</TabButton>
        ))}
      </TabBar>
      {error && <Msg>{error}</Msg>}

      {result && (
        <Card className="border-accent">
          <CardTitle>{result.reward.emoji} {result.reward.name}</CardTitle>
          <div className="flex items-center gap-4">
            <div className="rounded-lg border border-line bg-white p-1 leading-none"><QRCodeSVG value={result.code} size={110} marginSize={2} /></div>
            <div>
              <Muted>Twój kod{result.reward.category === 'Stadium' ? ' — pokaż go w punkcie na stadionie' : ''}:</Muted>
              <code className="font-mono text-2xl font-bold tracking-[0.12em]">{result.code}</code>
            </div>
          </div>
          <Button variant="ghost" onClick={() => setResult(null)}>Zamknij</Button>
        </Card>
      )}

      {tab !== 'Mine' && (
        <div className="flex flex-col gap-2">
          {rewards?.filter((r) => r.category === tab).map((r) => {
            const missing = r.cost - zety
            const soldOut = r.stock !== null && r.stock <= 0
            return (
              <div key={r.id} className="grid grid-cols-[44px_1fr_92px] items-center gap-3 rounded-xl border border-line bg-surface p-3 shadow-xs">
                <span className="grid size-11 place-items-center rounded-[10px] bg-surface-2 text-[1.4rem]">{r.emoji}</span>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <strong className="font-semibold">{r.name}</strong>
                  <span className="text-[0.84rem] text-muted">{r.description}</span>
                  <span className="text-[0.84rem]">
                    {r.sponsor && <Pill tone="partner" className="rounded px-1.5 text-[0.7rem]">{r.sponsor}</Pill>}
                    {r.stock !== null && <span className="text-muted"> zostało: {r.stock}</span>}
                  </span>
                  {missing > 0 && <ProgressBar value={(100 * zety) / r.cost} className="mt-1 h-1.5" />}
                </div>
                <Button variant="primary" className="px-1.5 text-[0.86rem]" disabled={missing > 0 || soldOut || busy === r.id} onClick={() => redeem(r)}>
                  {soldOut ? 'Brak' : `${r.cost} Z`}
                </Button>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'Mine' && (
        <ul className={listClass}>
          {mine.data?.map((m) => (
            <li key={m.id}>
              <span>{m.reward.emoji} {m.reward.name}<br /><span className="text-[0.84rem] text-muted">{new Date(m.createdAt).toLocaleDateString('pl-PL')}</span></span>
              <code className="font-mono font-bold tracking-[0.08em]">{m.code}</code>
            </li>
          ))}
          {prizes?.map((p) => (
            <li key={`p-${p.matchId}-${p.mode}-${p.rank}`}>
              <span>{p.emoji} {p.title}<br /><span className="text-[0.84rem] text-muted">{p.rank}. miejsce · {p.matchTitle}</span></span>
              <code className="font-mono font-bold tracking-[0.08em]">{p.code}</code>
            </li>
          ))}
          {mine.data?.length === 0 && prizes?.length === 0 && <li className="text-muted">Nie masz jeszcze nagród.</li>}
        </ul>
      )}
    </>
  )
}
