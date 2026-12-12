import { Trophy } from 'lucide-react'
import { useState } from 'react'
import { pollsApi } from '../api/endpoints'
import type { FanPoll } from '../api/types'
import { usePolling } from '../hooks/usePolling'
import { useUser } from '../hooks/UserContext'
import { pollKindLabels } from '../lib/format'
import { Button, Card, Msg, Muted, Pill, ResultRow, SectionTitle } from '../components/ui'


/** Głosowania kibiców — wynik widać po oddaniu głosu (żeby nie sugerować wyboru). */
export function PollsPanel() {
  const { refresh } = useUser()
  const { data: polls, setData } = usePolling(pollsApi.list, 20000)
  const [error, setError] = useState<string | null>(null)
  if (!polls || polls.length === 0) return null

  async function vote(poll: FanPoll, option: number) {
    setError(null)
    try {
      const updated = await pollsApi.vote(poll.id, option)
      setData((list) => list?.map((p) => (p.id === updated.id ? updated : p)) ?? null)
      void refresh()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <section>
      <SectionTitle>Głos kibiców</SectionTitle>
      {polls.map((p) => <PollCard key={p.id} poll={p} onVote={(o) => vote(p, o)} />)}
      {error && <Msg>{error}</Msg>}
    </section>
  )
}

export function PollCard({ poll, onVote }: { poll: FanPoll; onVote?: (option: number) => void }) {
  const results = poll.votes
  return (
    <Card className="gap-2.5">
      <div className="flex items-center justify-between">
        <Pill>{pollKindLabels[poll.kind]}</Pill>
        <span className="text-[0.84rem] text-muted">
          {poll.open ? `do ${new Date(poll.closesAt).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'zakończone'}
        </span>
      </div>
      <strong className="font-semibold">{poll.question}</strong>
      <div className="grid gap-1.5">
        {poll.options.map((o, i) => {
          const pct = results && poll.totalVotes > 0 ? Math.round((100 * results[i]) / poll.totalVotes) : 0
          const canVote = poll.open && poll.myVote === null && onVote
          return canVote ? (
            <Button key={i} className="justify-start text-left" onClick={() => onVote(i)}>{o}</Button>
          ) : (
            <ResultRow
              key={i}
              pct={pct}
              mine={poll.myVote === i}
              highlight={poll.leader === i}
              label={<>{poll.leader === i && !poll.open && <Trophy size={14} className="text-accent-ink" aria-hidden />}{o}{poll.myVote === i ? <span className="text-muted"> · Twój głos</span> : ''}</>}
              value={results ? `${pct}%` : ''}
            />
          )
        })}
      </div>
      <Muted>
        {poll.totalVotes} {plural(poll.totalVotes)}
        {poll.open && poll.myVote === null && onVote ? ' · +20 XP za głos' : ''}
      </Muted>
    </Card>
  )
}

function plural(n: number) {
  if (n === 1) return 'głos'
  const d = n % 10, t = n % 100
  return d >= 2 && d <= 4 && (t < 12 || t > 14) ? 'głosy' : 'głosów'
}
