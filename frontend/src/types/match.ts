export type MatchStatus = 'upcoming' | 'live' | 'completed';

export type ExtraType = 'none' | 'wide' | 'no-ball' | 'bye' | 'leg-bye' | 'penalty';

export type WicketKind =
  | 'none'
  | 'bowled'
  | 'caught'
  | 'lbw'
  | 'run-out'
  | 'stumped'
  | 'hit-wicket';

export type CommentarySource = 'default' | 'ai' | 'fallback';
export type CommentaryStatus = 'pending' | 'generated' | 'fallback';
export type PredictionBucket = '0-5' | '6-10' | '11+';

export interface TeamInfo {
  name: string;
  shortCode: string;
}

export interface Match {
  id: string;
  matchId: string;
  teamA: TeamInfo;
  teamB: TeamInfo;
  venue: string;
  status: MatchStatus;
  cycle: number;
  currentInnings: 1 | 2;
  battingTeam: string;
  bowlingTeam: string;
  totalRuns: number;
  wickets: number;
  overs: number;
  target: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface WicketInfo {
  isWicket: boolean;
  kind: WicketKind;
  playerOut: string;
  fielder: string;
}

export interface Ball {
  id: string;
  match: string;
  matchId: string;
  cycle: number;
  innings: 1 | 2;
  over: number;
  ball: number;
  seq: number;
  batsman: string;
  bowler: string;
  runs: number;
  extras: number;
  extraType: ExtraType;
  wicket: WicketInfo;
  deliveryType: string;
  commentary: string;
  commentarySource?: CommentarySource;
  commentaryStatus?: CommentaryStatus;
  timestamp: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MatchesResponse {
  matches: Match[];
}

export interface MatchResponse {
  match: Match;
}

export interface BallsResponse {
  balls: Ball[];
}

export interface PredictionPayload {
  innings: 1 | 2;
  over: number;
  bucket: PredictionBucket;
}

export interface Prediction {
  id: string;
  user: string;
  matchId: string;
  cycle: number;
  innings: 1 | 2;
  over: number;
  bucket: PredictionBucket;
  points: number;
  isScored: boolean;
  actualRuns: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface PredictionResponse {
  prediction: Prediction;
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  totalPoints: number;
  correctPredictions: number;
}

export interface LeaderboardResponse {
  matchId: string;
  cycle: number;
  leaderboard: LeaderboardEntry[];
}

export interface ChatMessage {
  id: string;
  user: string;
  userName: string;
  matchId: string;
  message: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatHistoryResponse {
  matchId: string;
  messages: ChatMessage[];
}

export interface ChatMessageResponse {
  message: ChatMessage;
}

export interface AskResponse {
  answer: string;
}

export interface RewindScoreState {
  cycle: number;
  innings: 1 | 2;
  battingTeam: string;
  bowlingTeam: string;
  totalRuns: number;
  wickets: number;
  overs: number;
  target: number | null;
  striker: string;
  nonStriker: string;
  currentBowler: string;
  inningsComplete: boolean;
  cycleComplete: boolean;
}

export interface RewindSnapshot {
  id: string;
  seq: number;
  cycle: number;
  innings: 1 | 2;
  over: number;
  ball: number;
  batsman: string;
  bowler: string;
  runs: number;
  extras: number;
  extraType: ExtraType;
  wicket: WicketInfo;
  deliveryType: string;
  commentary: string;
  commentarySource?: CommentarySource;
  timestamp: string;
  state: RewindScoreState;
}

export interface RewindResponse {
  matchId: string;
  activeCycle: number;
  cycles: number[];
  latestSeq: number;
  snapshots: RewindSnapshot[];
}
