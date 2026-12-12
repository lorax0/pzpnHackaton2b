import type { LeaderboardMode, MatchDetails, MatchStatus, Player, Prediction, PredictionType } from '../api/types'

export const statusLabel: Record<MatchStatus, string> = {
  Scheduled: 'Przed meczem',
  FirstHalf: '1. połowa',
  HalfTime: 'Przerwa',
  SecondHalf: '2. połowa',
  Finished: 'Koniec',
  Settled: 'Rozliczony',
}

export const isLive = (s: MatchStatus) => s === 'FirstHalf' || s === 'HalfTime' || s === 'SecondHalf'

export const predictionLabel: Record<PredictionType, string> = {
  Winner: 'Zwycięzca',
  ExactScore: 'Dokładny wynik',
  FirstScorer: 'Pierwszy strzelec',
  HalfTimeScore: 'Wynik końcowy (przerwa)',
  MvpVote: 'Zawodnik meczu',
}

export const basePoints: Record<PredictionType, number> = {
  Winner: 50,
  ExactScore: 150,
  FirstScorer: 100,
  HalfTimeScore: 80,
  MvpVote: 30,
}

export function formatKickoff(iso: string) {
  return new Date(iso).toLocaleString('pl-PL', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const playerLabel = (p: Player) => `${p.number}. ${p.name}`

export const modeLabels: Record<LeaderboardMode, string> = {
  All: 'Ogólny',
  Stadium: '🏟️ Stadion',
  Couch: '🛋️ Kanapa',
}

export function describePrediction(p: Prediction, match: MatchDetails) {
  switch (p.type) {
    case 'Winner':
      return p.outcome === 'Home' ? match.home.name : p.outcome === 'Away' ? match.away.name : 'Remis'
    case 'ExactScore':
    case 'HalfTimeScore':
      return `${p.homeGoals}:${p.awayGoals}`
    case 'FirstScorer':
      return p.playerName ?? 'Nikt nie strzeli'
    case 'MvpVote':
      return p.playerName ?? '—'
  }
}

export const kindLabels: Record<import('../api/types').FaceClipKind, string> = {
  Celebration: '🙌 Cieszynka',
  GoalAction: '⚽ Akcja bramkowa',
  Other: '🎞️ Inne',
}

export const pollKindLabels: Record<'GoalSong' | 'GoalOfMonth' | 'Other', string> = {
  GoalSong: '🎵 Piosenka po golu',
  GoalOfMonth: '⚽ Gol miesiąca',
  Other: '🗳️ Głosowanie',
}
