export type MatchStatus = 'Scheduled' | 'FirstHalf' | 'HalfTime' | 'SecondHalf' | 'Finished' | 'Settled'
export type CardMode = 'Couch' | 'Stadium'
export type PredictionType = 'Winner' | 'ExactScore' | 'FirstScorer' | 'HalfTimeScore' | 'MvpVote'
export type MatchOutcome = 'Home' | 'Draw' | 'Away'
export type LeaderboardMode = 'All' | 'Stadium' | 'Couch'
export type CheckInMethod = 'StadiumCode' | 'Gps' | 'TvCode'

export interface User {
  id: string
  nick: string
  xp: number
  zety: number
  birthYear: number | null
  city: string | null
  createdAt: string
  photoUrl: string | null
}

export interface Team {
  id: number
  name: string
  shortName: string
  color: string
}

export interface Player {
  id: number
  name: string
  number: number
  position: string
  teamId: number
}

export interface Goal {
  id: number
  minute: number
  teamId: number
  playerId: number | null
  playerName: string | null
  ownGoal: boolean
}

export interface MatchSummary {
  id: number
  home: Team
  away: Team
  kickoffAt: string
  competition: string
  stadiumName: string
  status: MatchStatus
  homeScore: number
  awayScore: number
}

export interface MatchDetails extends MatchSummary {
  halfTimeHomeScore: number | null
  halfTimeAwayScore: number | null
  mvp: Player | null
  goals: Goal[]
  homePlayers: Player[]
  awayPlayers: Player[]
}

export interface Prediction {
  id: number
  type: PredictionType
  outcome: MatchOutcome | null
  homeGoals: number | null
  awayGoals: number | null
  playerId: number | null
  playerName: string | null
  points: number | null
  clientCreatedAt: string
}

export interface Card {
  id: number
  matchId: number
  mode: CardMode
  checkedIn: boolean
  checkedInAt: string | null
  sector: string | null
  points: number
  settledAt: string | null
  windows: { preMatch: boolean; halfTime: boolean; mvpVote: boolean; flash: boolean; flashesLeft: number }
  predictions: Prediction[]
  flashes: Flash[]
}

export interface Flash {
  id: number
  placedAt: string
  expiresAt: string
  state: 'Pending' | 'Hit' | 'Miss'
  points: number | null
}

export interface SubmitPrediction {
  type: PredictionType
  outcome?: MatchOutcome | null
  homeGoals?: number | null
  awayGoals?: number | null
  playerId?: number | null
  clientCreatedAt?: string
}

export interface CheckInRequest {
  method: CheckInMethod
  code?: string
  lat?: number
  lng?: number
  sector?: string
}

export interface LeaderboardEntry {
  rank: number
  userId: string
  nick: string
  points: number
  photoUrl: string | null
  avatar?: Avatar | null
}

export interface Leaderboard {
  mode: LeaderboardMode
  entries: LeaderboardEntry[]
  me: LeaderboardEntry | null
}

export interface Badge {
  code: string
  emoji: string
  name: string
  description: string
  earned: boolean
  progress: number
  goal: number
}

export interface Souvenir {
  cardId: number
  match: MatchSummary
  mode: CardMode
  sector: string | null
  points: number
  correctPredictions: number
  totalPredictions: number
}

export interface PointTransaction {
  id: number
  xp: number
  zety: number
  reason: string
  matchId: number | null
  createdAt: string
}

export interface Profile {
  user: User
  level: string
  nextLevelXp: number
  stats: {
    matchesPlayed: number
    stadiumVisits: number
    currentStadiumStreak: number
    bestStadiumStreak: number
    bestMatchPoints: number
    bestCorrectStreak: number
    correctPredictions: number
    settledPredictions: number
    accuracy: number
    favouritePlayer: Player | null
    ageGroupPercentile: number | null
    ageGroup: string | null
    cityStadiumPercentile: number | null
  }
  badges: Badge[]
  souvenirs: Souvenir[]
  recentTransactions: PointTransaction[]
}

export interface AdminMatch {
  match: MatchDetails
  stadiumCode: string
  cardsCount: number
  checkedInStadium: number
  checkedInCouch: number
}

export interface TvCode {
  code: string
  validUntil: string
  periodSeconds: number
}

export interface QuizState {
  date: string
  started: boolean
  finished: boolean
  hints: { label: string; value: string }[]
  deadline: string | null
  stageSeconds: number
  wrongGuesses: string[]
  correct: boolean | null
  points: number
  answer: Player | null
  answerTeam: string | null
  dailyStreak: number
  bestDailyStreak: number
  streakBonus: number | null
  maxPoints: number
}

export interface QuizPlayerOption {
  id: number
  name: string
  team: string
}

export interface PenaltyKick {
  shotZone: number
  keeperZone: number
  goal: boolean
}

export interface PenaltyState {
  current: { id: number; kicks: PenaltyKick[]; goals: number; shotsLeft: number; finished: boolean; points: number } | null
  lastKick: PenaltyKick | null
  pointsToday: number
  dailyCap: number
  shootoutsToday: number
  bestGoalsToday: number
}

export interface Reward {
  id: number
  name: string
  description: string
  emoji: string
  category: 'Stadium' | 'Couch'
  sponsor: string | null
  cost: number
  stock: number | null
}

export interface Redemption {
  id: number
  reward: Reward
  code: string
  cost: number
  createdAt: string
}

export interface Avatar {
  standName: string
  scannedAt: string
  heightCm: number
  build: 'slim' | 'regular' | 'broad'
  skinTone: string
  hairColor: string
  jerseyName: string
  jerseyNumber: number
  awayKit: boolean
  scarf: boolean
  facePaint: boolean
  cap: boolean
}

export type AvatarCustomization = Pick<Avatar, 'jerseyName' | 'jerseyNumber' | 'awayKit' | 'scarf' | 'facePaint' | 'cap'>

export interface StandSession {
  code: string
  standName: string
  state: 'Waiting' | 'Paired' | 'Completed' | 'Expired'
  nick: string | null
  expiresAt: string
  avatar: Avatar | null
  awardedXp: number
  photoUrl: string | null
}

export type StandArenaState = 'Lobby' | 'Playing' | 'Finished' | 'Expired'

export interface StandArenaPlayer {
  slot: 1 | 2
  userId: string
  nick: string
  avatar: Avatar | null
  photoUrl: string | null
  points: number
}

/** Mecz „Główek” na ekranie standu — dwóch kibiców na jednym urządzeniu. */
export interface StandArena {
  code: string
  standName: string
  state: StandArenaState
  players: StandArenaPlayer[]
  durationSeconds: number
  startedAt: string | null
  score1: number | null
  score2: number | null
  nextCode: string | null
  mySlot: 1 | 2 | null
}

export interface DuelRound {
  number: number
  myShot: number
  myDive: number
  opponentShot: number
  opponentDive: number
  iScored: boolean
  opponentScored: boolean
}

export interface Duel {
  id: number
  status: 'Waiting' | 'Active' | 'Finished' | 'Cancelled'
  opponentNick: string | null
  opponentIsBot: boolean
  round: number
  suddenDeath: boolean
  roundDeadline: string | null
  iMoved: boolean
  opponentMoved: boolean
  myScore: number
  opponentScore: number
  rounds: DuelRound[]
  result: 'Win' | 'Draw' | 'Loss' | null
  pointsAwarded: number
  botAvailableAt: string | null
}

export interface League {
  id: number
  name: string
  inviteCode: string
  isOwner: boolean
  ownerNick: string
  memberCount: number
  createdAt: string
}

export interface LeagueInvite {
  name: string
  ownerNick: string
  memberCount: number
  full: boolean
  alreadyMemberOf: number | null
}

export type QuestionAudience = 'All' | 'Stadium'
export type QuestionState = 'Open' | 'Closed' | 'Resolved'

export interface Question {
  id: number
  text: string
  options: string[]
  audience: QuestionAudience
  sponsor: string | null
  points: number
  closesAt: string
  state: QuestionState
  correctOption: number | null
  myOption: number | null
  myPoints: number | null
  canAnswer: boolean
  lockReason: string | null
  results: number[] | null
  totalAnswers: number
}

export interface AdminQuestion {
  id: number
  text: string
  options: string[]
  audience: QuestionAudience
  sponsor: string | null
  points: number
  closesAt: string
  state: QuestionState
  correctOption: number | null
  counts: number[]
  totalAnswers: number
  winners: number
}

export interface CreateQuestion {
  text: string
  options: string[]
  audience: QuestionAudience
  sponsor: string | null
  points: number
  durationMinutes: number
}

export type FaceClipKind = 'Celebration' | 'GoalAction' | 'Other'

export interface FaceKeyframe {
  t: number
  x: number
  y: number
  size: number
  rotation: number
  visible: boolean
}

export interface FaceClip {
  id: number
  title: string
  kind: FaceClipKind
  videoUrl: string
  durationSeconds: number
  width: number
  height: number
  keyframes: FaceKeyframe[]
  published: boolean
  createdAt: string
}

export interface HeadballSummary {
  todayPoints: number
  dailyCap: number
  played: number
  wins: number
  draws: number
  losses: number
}

export interface HeadballResult {
  result: 'Win' | 'Draw' | 'Loss'
  points: number
  todayPoints: number
  dailyCap: number
}

export interface QuizDuelReveal {
  round: number
  text: string
  options: string[]
  correct: number
  myChoice: number | null
  opponentChoice: number | null
  myPoints: number
  opponentPoints: number
}

export interface QuizDuel {
  id: number
  status: 'Waiting' | 'Active' | 'Finished' | 'Cancelled'
  opponentNick: string | null
  opponentIsBot: boolean
  round: number
  totalRounds: number
  question: {
    round: number
    text: string
    options: string[]
    openAt: string
    deadline: string
    myChoice: number | null
    opponentAnswered: boolean
  } | null
  revealed: QuizDuelReveal[]
  nextAt: string | null
  myScore: number
  opponentScore: number
  result: 'Win' | 'Draw' | 'Loss' | null
  pointsAwarded: number
  botAvailableAt: string | null
  serverNow: string
}

export interface FanPoll {
  id: number
  kind: 'GoalSong' | 'GoalOfMonth' | 'Other'
  question: string
  options: string[]
  votes: number[] | null
  totalVotes: number
  myVote: number | null
  closesAt: string
  open: boolean
  leader: number | null
}

export interface WatchRoomSummary {
  id: number
  matchId: number
  name: string
  code: string
  memberCount: number
}

export interface RoomMessage {
  id: number
  userId: string
  nick: string
  photoUrl: string | null
  text: string
  createdAt: string
}

export interface WatchRoom {
  id: number
  matchId: number
  name: string
  code: string
  members: { userId: string; nick: string; photoUrl: string | null; points: number; checkedIn: boolean; isOwner: boolean }[]
  messages: RoomMessage[]
}

export interface WatchRoomInvite {
  roomId: number
  name: string
  matchId: number
  matchTitle: string
  ownerNick: string
  memberCount: number
  full: boolean
  alreadyMember: boolean
}

export interface MatchPrize {
  matchId: number
  matchTitle: string
  mode: 'Stadium' | 'Couch'
  rank: number
  title: string
  emoji: string
  userId: string
  nick: string
  points: number
  mine: boolean
  code: string | null
  createdAt: string
}
