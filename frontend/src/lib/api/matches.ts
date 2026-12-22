import { apiRequest } from './client';
import type {
  AskResponse,
  BallsResponse,
  ChatHistoryResponse,
  ChatMessageResponse,
  LeaderboardResponse,
  MatchesResponse,
  MatchResponse,
  PredictionPayload,
  PredictionResponse,
  RewindResponse,
} from '@/types/match';

export function getMatches(signal?: AbortSignal): Promise<MatchesResponse> {
  return apiRequest<MatchesResponse>('/api/matches', {
    cache: 'no-store',
    signal,
  });
}

export function getMatch(matchId: string, signal?: AbortSignal): Promise<MatchResponse> {
  return apiRequest<MatchResponse>(`/api/matches/${encodeURIComponent(matchId)}`, {
    cache: 'no-store',
    signal,
  });
}

export function getMatchBalls(
  matchId: string,
  options: { since?: number; cycle?: number; signal?: AbortSignal } = {}
): Promise<BallsResponse> {
  const params = new URLSearchParams();
  if (options.since !== undefined) {
    params.set('since', String(options.since));
  }
  if (options.cycle !== undefined) {
    params.set('cycle', String(options.cycle));
  }
  const query = params.toString();
  const path = `/api/matches/${encodeURIComponent(matchId)}/balls${query ? `?${query}` : ''}`;

  return apiRequest<BallsResponse>(path, {
    cache: 'no-store',
    signal: options.signal,
  });
}

export function submitPrediction(
  matchId: string,
  payload: PredictionPayload,
  token: string
): Promise<PredictionResponse> {
  return apiRequest<PredictionResponse>(
    `/api/matches/${encodeURIComponent(matchId)}/predictions`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
      token,
    }
  );
}

export function getLeaderboard(
  matchId: string,
  options: { cycle?: number; signal?: AbortSignal } = {}
): Promise<LeaderboardResponse> {
  const params = new URLSearchParams();
  if (options.cycle !== undefined) {
    params.set('cycle', String(options.cycle));
  }
  const query = params.toString();
  const path = `/api/matches/${encodeURIComponent(matchId)}/leaderboard${query ? `?${query}` : ''}`;

  return apiRequest<LeaderboardResponse>(path, {
    cache: 'no-store',
    signal: options.signal,
  });
}

export function getChatHistory(
  matchId: string,
  options: { limit?: number; signal?: AbortSignal } = {}
): Promise<ChatHistoryResponse> {
  const params = new URLSearchParams();
  if (options.limit !== undefined) {
    params.set('limit', String(options.limit));
  }
  const query = params.toString();
  const path = `/api/matches/${encodeURIComponent(matchId)}/chat${query ? `?${query}` : ''}`;

  return apiRequest<ChatHistoryResponse>(path, {
    cache: 'no-store',
    signal: options.signal,
  });
}

export function sendChatMessage(
  matchId: string,
  payload: { message: string; clientMessageId?: string },
  token: string
): Promise<ChatMessageResponse> {
  return apiRequest<ChatMessageResponse>(
    `/api/matches/${encodeURIComponent(matchId)}/chat`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
      token,
    }
  );
}

export function askTheMatch(
  matchId: string,
  question: string,
  token: string
): Promise<AskResponse> {
  return apiRequest<AskResponse>(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
    method: 'POST',
    body: JSON.stringify({ question }),
    token,
  });
}

export function getMatchRewind(
  matchId: string,
  options: { since?: number; cycle?: number; signal?: AbortSignal } = {}
): Promise<RewindResponse> {
  const params = new URLSearchParams();
  if (options.since !== undefined) {
    params.set('since', String(options.since));
  }
  if (options.cycle !== undefined) {
    params.set('cycle', String(options.cycle));
  }
  const query = params.toString();
  const path = `/api/matches/${encodeURIComponent(matchId)}/rewind${query ? `?${query}` : ''}`;

  return apiRequest<RewindResponse>(path, {
    cache: 'no-store',
    signal: options.signal,
  });
}
