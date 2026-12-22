import type { Ball, ChatMessage, CommentarySource } from './match';

export type ConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'syncing'
  | 'caught_up'
  | 'disconnected'
  | 'error';

export interface BallSocketEvent extends Ball {
  type: 'ball';
}

export interface BallCommentaryEvent {
  type: 'ball:commentary';
  matchId: string;
  ballId: string;
  seq: number;
  cycle: number;
  innings: 1 | 2;
  over: number;
  ball: number;
  commentary: string;
  commentarySource: CommentarySource;
  updatedAt: string;
}

export interface ChatErrorEvent {
  error: string;
  statusCode?: number;
  code?: string;
  retryAfterMs?: number;
}

export interface ChatSendPayload {
  message: string;
  clientMessageId?: string;
  matchId?: string;
}

export interface ChatSendAck {
  ok: boolean;
  message?: ChatMessage;
  error?: string;
  statusCode?: number;
  code?: string;
  retryAfterMs?: number;
}
