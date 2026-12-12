import { Trophy } from 'lucide-react'
import { useState } from 'react'
import { pollsApi } from '../api/endpoints'
import type { FanPoll } from '../api/types'
import { usePolling } from '../hooks/usePolling'
import { useUser } from '../hooks/UserContext'
import { pollKindLabels } from '../lib/format'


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
      <h2>Głos kibiców</h2>
      {polls.map((p) => <PollCard key={p.id} poll={p} onVote={(o) => vote(p, o)} />)}
      {error && <p className="error">{error}</p>}
    </section>
  )
}

export function PollCard({ poll, onVote }: { poll: FanPoll; onVote?: (option: number) => void }) {
  const results = poll.votes
  return (
    <div className="card poll">
      <div className="poll-head">
        <span className="pill">{pollKindLabels[poll.kind]}</span>
        <span className="muted small">{poll.open ? `do ${new Date(poll.closesAt).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'zakończone'}</span>
      </div>
      <strong>{poll.question}</strong>
      <div className="poll-options">
        {poll.options.map((o, i) => {
          const pct = results && poll.totalVotes > 0 ? Math.round((100 * results[i]) / poll.totalVotes) : 0
          const canVote = poll.open && poll.myVote === null && onVote
          return canVote ? (
            <button key={i} onClick={() => onVote(i)}>{o}</button>
          ) : (
            <div key={i} className={`poll-result${poll.myVote === i ? ' mine' : ''}${poll.leader === i ? ' leader' : ''}`}>
              <div className="bar" style={{ width: `${pct}%` }} />
              <span>{poll.leader === i && !poll.open && <Trophy size={14} className="icon" aria-hidden />}{o}{poll.myVote === i ? ' · Twój głos' : ''}</span>
              <span className="pct">{results ? `${pct}%` : ''}</span>
            </div>
          )
        })}
      </div>
      <p className="muted small">
        {poll.totalVotes} {plural(poll.totalVotes)}
        {poll.open && poll.myVote === null && onVote ? ' · +20 XP za głos' : ''}
      </p>
    </div>
  )
}

function plural(n: number) {
  if (n === 1) return 'głos'
  const d = n % 10, t = n % 100
  return d >= 2 && d <= 4 && (t < 12 || t > 14) ? 'głosy' : 'głosów'
}
