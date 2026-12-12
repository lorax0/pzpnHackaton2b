import type { MatchDetails, MatchSummary } from '../api/types'
import { formatKickoff, isLive, statusLabel } from '../lib/format'

export function TeamBadge({ name, shortName, color }: { name: string; shortName: string; color: string }) {
  return (
    <div className="team">
      <span className="crest" style={{ background: color }}>{shortName}</span>
      <span className="team-name">{name}</span>
    </div>
  )
}

export function Scoreboard({ match, big }: { match: MatchSummary | MatchDetails; big?: boolean }) {
  const started = match.status !== 'Scheduled'
  const goals = 'goals' in match ? match.goals : []
  return (
    <div className={`scoreboard${big ? ' big' : ''}`}>
      <div className="scoreline">
        <TeamBadge {...match.home} />
        <div className="score">
          {started ? (
            <strong>{match.homeScore} : {match.awayScore}</strong>
          ) : (
            <span className="kickoff">{formatKickoff(match.kickoffAt)}</span>
          )}
          <span className={`status${isLive(match.status) ? ' live' : ''}`}>{statusLabel[match.status]}</span>
        </div>
        <TeamBadge {...match.away} />
      </div>
      {goals.length > 0 && (
        <ul className="goals">
          {goals.map((g) => (
            <li key={g.id} className={g.teamId === match.home.id ? 'home' : 'away'}>
              <span className="min">{g.minute}′</span> {g.playerName ?? 'gol'}{g.ownGoal ? ' (sam.)' : ''}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
