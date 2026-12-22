import { io, type Socket } from 'socket.io-client';
import { publicEnv } from '@/lib/env';
import type { ChatMessage } from '@/types/match';
import type {
  BallCommentaryEvent,
  BallSocketEvent,
  ChatErrorEvent,
  ChatSendAck,
  ChatSendPayload,
} from '@/types/socket';

export interface ServerToClientEvents {
  ball: (event: BallSocketEvent) => void;
  'ball:commentary': (event: BallCommentaryEvent) => void;
  'chat:message': (message: ChatMessage) => void;
  'chat:error': (error: ChatErrorEvent) => void;
}

export interface ClientToServerEvents {
  'chat:send': (payload: ChatSendPayload, ack?: (response: ChatSendAck) => void) => void;
}

export type MatchSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface CreateMatchSocketOptions {
  matchId: string;
  since?: number | null;
  token?: string | null;
}

export function createMatchSocket({
  matchId,
  since,
  token,
}: CreateMatchSocketOptions): MatchSocket {
  const query: Record<string, string> = {
    matchId,
  };

  if (since !== undefined && since !== null && Number.isInteger(since) && since >= 0) {
    query.since = String(since);
  }

  return io(publicEnv.apiUrl, {
    path: '/ws',
    query,
    ...(token ? { auth: { token } } : {}),
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });
}
