import { api, del, post, put } from './client'
import type {
  AdminMatch,
  Avatar,
  AvatarCustomization,
  Duel,
  StandSession,
  StandArena,
  Card,
  CheckInRequest,
  Leaderboard,
  League,
  HeadballSummary,
  HeadballResult,
  QuizDuel,
  FanPoll,
  RoomMessage,
  WatchRoom,
  WatchRoomInvite,
  WatchRoomSummary,
  MatchPrize,
  FaceClip,
  FaceClipKind,
  FaceKeyframe,
  Question,
  AdminQuestion,
  CreateQuestion,
  LeagueInvite,
  LeaderboardMode,
  MatchDetails,
  MatchStatus,
  MatchSummary,
  PenaltyState,
  Profile,
  Redemption,
  Reward,
  QuizPlayerOption,
  QuizState,
  SubmitPrediction,
  Team,
  TvCode,
  User,
} from './types'

export const usersApi = {
  login: (nick: string) => post<User>('/users/login', { nick }),
  me: () => api<User>('/me'),
  update: (data: { birthYear: number | null; city: string | null }) => put<User>('/me', data),
  profile: () => api<Profile>('/me/profile'),
}

export const matchesApi = {
  list: () => api<MatchSummary[]>('/matches'),
  get: (id: number) => api<MatchDetails>(`/matches/${id}`),
  leaderboard: (id: number, mode: LeaderboardMode, top = 10) =>
    api<Leaderboard>(`/matches/${id}/leaderboard?mode=${mode}&top=${top}`),
}

export const cardApi = {
  get: (matchId: number) => api<Card>(`/matches/${matchId}/card`),
  checkIn: (matchId: number, req: CheckInRequest) =>
    post<{ card: Card; awardedXp: number }>(`/matches/${matchId}/card/check-in`, req),
  predict: (matchId: number, req: SubmitPrediction) => post<Card>(`/matches/${matchId}/card/predictions`, req),
  flash: (matchId: number) => post<Card>(`/matches/${matchId}/card/flash`),
}

export const leaderboardApi = {
  season: (mode: LeaderboardMode, top = 20) => api<Leaderboard>(`/leaderboards/season?mode=${mode}&top=${top}`),
}

export const quizApi = {
  today: () => api<QuizState>('/quiz/today'),
  start: () => post<QuizState>('/quiz/today/start'),
  guess: (playerId: number) => post<QuizState>('/quiz/today/guess', { playerId }),
  players: () => api<QuizPlayerOption[]>('/quiz/players'),
}

export const penaltyApi = {
  today: () => api<PenaltyState>('/penalties/today'),
  shoot: (zone: number) => post<PenaltyState>('/penalties/shot', { zone }),
}

export const rewardsApi = {
  list: () => api<Reward[]>('/rewards'),
  redeem: (id: number) => post<Redemption>(`/rewards/${id}/redeem`),
  mine: () => api<Redemption[]>('/me/rewards'),
}

export const avatarApi = {
  /** undefined = kibic jeszcze się nie skanował (204). */
  get: () => api<Avatar | undefined>('/avatar'),
  customize: (c: AvatarCustomization) => put<Avatar>('/avatar', c),
  pair: (code: string) => post<StandSession>('/avatar/pair', { code }),
  uploadPhoto: (png: Blob) =>
    api<{ photoUrl: string }>('/me/photo', { method: 'PUT', body: png, headers: { 'Content-Type': 'image/png' } }),
  deletePhoto: () => del<void>('/me/photo'),
  clipRecorded: () => post<{ awardedXp: number; user: User }>('/me/clips'),
}

export const standApi = {
  create: (standName: string) => post<StandSession>('/stands/sessions', { standName }),
  get: (code: string) => api<StandSession>(`/stands/sessions/${code}`),
  complete: (code: string) => post<StandSession>(`/stands/sessions/${code}/complete`),
  uploadPhoto: (code: string, png: Blob) =>
    api<{ photoUrl: string }>(`/stands/sessions/${code}/photo`, { method: 'PUT', body: png, headers: { 'Content-Type': 'image/png' } }),
}

/** Telefon kibica w arenie na standzie. */
export const arenaApi = {
  get: (code: string) => api<StandArena>(`/arena/${encodeURIComponent(code)}`),
  join: (code: string) => post<StandArena>(`/arena/${encodeURIComponent(code)}/join`),
}

/** Ekran standu: lobby, start, wynik i rewanż areny. */
export const standArenaApi = {
  create: (standName: string) => post<StandArena>('/stands/arena', { standName }),
  get: (code: string) => api<StandArena>(`/stands/arena/${code}`),
  removePlayer: (code: string, slot: 1 | 2) => del<StandArena>(`/stands/arena/${code}/players/${slot}`),
  start: (code: string) => post<StandArena>(`/stands/arena/${code}/start`),
  finish: (code: string, score1: number, score2: number) => post<StandArena>(`/stands/arena/${code}/finish`, { score1, score2 }),
  rematch: (code: string) => post<StandArena>(`/stands/arena/${code}/rematch`),
}

export const duelApi = {
  queue: () => post<Duel>('/duels/queue'),
  /** undefined = brak trwającego pojedynku (204). */
  active: () => api<Duel | undefined>('/duels/active'),
  get: (id: number) => api<Duel>(`/duels/${id}`),
  move: (id: number, shotZone: number, diveZone: number) => post<Duel>(`/duels/${id}/moves`, { shotZone, diveZone }),
  bot: (id: number) => post<Duel>(`/duels/${id}/bot`),
  cancel: (id: number) => post<Duel>(`/duels/${id}/cancel`),
}

export const adminApi = {
  teams: () => api<Team[]>('/admin/teams'),
  match: (id: number) => api<AdminMatch>(`/admin/matches/${id}`),
  setStatus: (id: number, status: MatchStatus) => post<AdminMatch>(`/admin/matches/${id}/status`, { status }),
  addGoal: (id: number, goal: { teamId: number; playerId: number | null; minute: number; ownGoal: boolean }) =>
    post<AdminMatch>(`/admin/matches/${id}/goals`, goal),
  removeGoal: (id: number, goalId: number) => del<AdminMatch>(`/admin/matches/${id}/goals/${goalId}`),
  tvCode: (id: number) => api<TvCode>(`/admin/matches/${id}/tv-code`),
  demoFans: (id: number) => post<{ created: number }>(`/admin/matches/${id}/demo-fans`),
  settle: (id: number) => post<{ cardsSettled: number; pointsAwarded: number; prizes: number }>(`/admin/matches/${id}/settle`),
  createMatch: (req: {
    homeTeamId: number
    awayTeamId: number
    kickoffAt: string
    competition: string
    stadiumName: string
    stadiumLat: number
    stadiumLng: number
  }) => post<AdminMatch>('/admin/matches', req),
}

export const leaguesApi = {
  mine: () => api<League[]>('/leagues'),
  create: (name: string) => post<League>('/leagues', { name }),
  invite: (code: string) => api<LeagueInvite>(`/leagues/invite/${encodeURIComponent(code)}`),
  join: (code: string) => post<League>('/leagues/join', { code }),
  get: (id: number) => api<League>(`/leagues/${id}`),
  leaderboard: (id: number, mode: LeaderboardMode, matchId: number | null) =>
    api<Leaderboard>(`/leagues/${id}/leaderboard?mode=${mode}${matchId ? `&matchId=${matchId}` : ''}`),
  leave: (id: number) => post<void>(`/leagues/${id}/leave`),
}

export const questionsApi = {
  list: (matchId: number) => api<Question[]>(`/matches/${matchId}/questions`),
  answer: (matchId: number, questionId: number, option: number) =>
    post<Question>(`/matches/${matchId}/questions/${questionId}/answer`, { option }),
  adminList: (matchId: number) => api<AdminQuestion[]>(`/admin/matches/${matchId}/questions`),
  create: (matchId: number, q: CreateQuestion) => post<AdminQuestion>(`/admin/matches/${matchId}/questions`, q),
  close: (questionId: number) => post<AdminQuestion>(`/admin/questions/${questionId}/close`),
  resolve: (questionId: number, correctOption: number) =>
    post<AdminQuestion>(`/admin/questions/${questionId}/resolve`, { correctOption }),
}

export const faceClipsApi = {
  published: () => api<FaceClip[]>('/face-clips'),
  all: () => api<FaceClip[]>('/admin/face-clips'),
  upload: (file: Blob, meta: { title: string; kind: FaceClipKind; duration: number; width: number; height: number }) =>
    api<FaceClip>(
      `/admin/face-clips?title=${encodeURIComponent(meta.title)}&kind=${meta.kind}&duration=${meta.duration}&width=${meta.width}&height=${meta.height}`,
      { method: 'POST', body: file, headers: { 'Content-Type': file.type || 'video/mp4' } },
    ),
  update: (id: number, data: { title: string; kind: FaceClipKind; keyframes: FaceKeyframe[]; published: boolean }) =>
    put<FaceClip>(`/admin/face-clips/${id}`, data),
  remove: (id: number) => del<void>(`/admin/face-clips/${id}`),
}

export const headballApi = {
  summary: () => api<HeadballSummary>('/headball'),
  start: (difficulty: 'Easy' | 'Normal' | 'Hard') =>
    post<{ matchId: number; durationSeconds: number }>('/headball/matches', { difficulty }),
  finish: (id: number, myGoals: number, botGoals: number) =>
    post<HeadballResult>(`/headball/matches/${id}/finish`, { myGoals, botGoals }),
}

export const quizDuelApi = {
  queue: () => post<QuizDuel>('/quiz-duels/queue'),
  active: () => api<QuizDuel | undefined>('/quiz-duels/active'),
  get: (id: number) => api<QuizDuel>(`/quiz-duels/${id}`),
  answer: (id: number, round: number, choice: number) => post<QuizDuel>(`/quiz-duels/${id}/answers`, { round, choice }),
  bot: (id: number) => post<QuizDuel>(`/quiz-duels/${id}/bot`),
  cancel: (id: number) => post<QuizDuel>(`/quiz-duels/${id}/cancel`),
}

export const pollsApi = {
  list: () => api<FanPoll[]>('/polls'),
  vote: (id: number, option: number) => post<FanPoll>(`/polls/${id}/vote`, { option }),
  goalSong: () => api<{ title: string; votes: number; final: boolean } | undefined>('/polls/goal-song'),
  all: () => api<FanPoll[]>('/admin/polls'),
  create: (data: { kind: FanPoll['kind']; question: string; options: string[]; durationHours: number }) => post<FanPoll>('/admin/polls', data),
  close: (id: number) => post<FanPoll>(`/admin/polls/${id}/close`),
  remove: (id: number) => del<void>(`/admin/polls/${id}`),
}

export const roomsApi = {
  mine: (matchId: number) => api<WatchRoomSummary[]>(`/matches/${matchId}/rooms`),
  create: (matchId: number, name: string) => post<WatchRoom>(`/matches/${matchId}/rooms`, { name }),
  invite: (code: string) => api<WatchRoomInvite>(`/rooms/invite/${encodeURIComponent(code)}`),
  join: (code: string) => post<WatchRoom>(`/rooms/join/${encodeURIComponent(code.trim())}`),
  get: (id: number, after = 0) => api<WatchRoom>(`/rooms/${id}?after=${after}`),
  send: (id: number, text: string) => post<RoomMessage>(`/rooms/${id}/messages`, { text }),
  leave: (id: number) => post<void>(`/rooms/${id}/leave`),
}

export const prizesApi = {
  match: (matchId: number) => api<MatchPrize[]>(`/matches/${matchId}/prizes`),
  mine: () => api<MatchPrize[]>('/me/prizes'),
}
