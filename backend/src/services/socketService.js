import mongoose from 'mongoose';
import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { Ball } from '../models/Ball.js';
import { Match, MATCH_ID_REGEX } from '../models/Match.js';
import { User } from '../models/User.js';
import { verifyToken } from '../utils/jwt.js';
import { onBallPersisted } from './ballEvents.js';
import { onChatMessage } from './chatEvents.js';
import { sendChatMessage } from './chatService.js';
import { onBallCommentary } from './commentaryEvents.js';

export const WS_PATH = '/ws';

const NON_NEGATIVE_INT_REGEX = /^\d+$/;

let ioInstance = null;
let unsubscribeBallListener = null;
let unsubscribeChatListener = null;
let unsubscribeCommentaryListener = null;

// Map<matchId, Set<{ socket, state: { replaying, lastEmittedSeq, buffer } }>>
const matchSubscribers = new Map();

export const getMatchRoom = (matchId) => `match:${matchId}`;
export const getChatRoom = (matchId) => `chat:${matchId}`;

export const formatBallEvent = (ballDoc) => {
  const plain =
    ballDoc && typeof ballDoc.toJSON === 'function' ? ballDoc.toJSON() : { ...ballDoc };

  if (plain._id) {
    plain.id = plain._id.toString();
    delete plain._id;
  }
  delete plain.__v;

  return {
    type: 'ball',
    ...plain,
    seq: plain.seq,
  };
};

const parseMatchId = (rawMatchId) => {
  if (Array.isArray(rawMatchId) || typeof rawMatchId !== 'string') {
    return { error: 'Query parameter "matchId" is required and must be a single string.' };
  }

  const normalized = rawMatchId.trim().toLowerCase();
  if (!normalized || !MATCH_ID_REGEX.test(normalized)) {
    return { error: 'Query parameter "matchId" has an invalid format.' };
  }

  return { value: normalized };
};

const parseSince = (rawSince) => {
  if (rawSince === undefined) {
    return { value: null };
  }

  if (Array.isArray(rawSince)) {
    return { error: 'Query parameter "since" must be provided only once.' };
  }

  if (typeof rawSince !== 'string' || !NON_NEGATIVE_INT_REGEX.test(rawSince.trim())) {
    return { error: 'Query parameter "since" must be a non-negative integer.' };
  }

  const parsed = Number(rawSince.trim());
  if (!Number.isSafeInteger(parsed)) {
    return { error: 'Query parameter "since" exceeds safe integer range.' };
  }

  return { value: parsed };
};

const resolveSocketMatch = async (matchId) => {
  if (mongoose.connection.readyState !== 1) {
    return { error: 'Database is not connected.' };
  }

  const match = await Match.findOne({ matchId }).select('matchId').lean();
  if (!match) {
    return { error: `Match not found: ${matchId}` };
  }

  return { match };
};

const extractHandshakeToken = (handshake) => {
  const authToken = handshake?.auth?.token;
  if (typeof authToken === 'string' && authToken.trim().length > 0) {
    return authToken.trim();
  }

  const authHeader = handshake?.headers?.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const headerToken = authHeader.slice('Bearer '.length).trim();
    if (headerToken.length > 0) {
      return headerToken;
    }
  }

  return null;
};

const resolveSocketUser = async (handshake) => {
  const token = extractHandshakeToken(handshake);
  if (!token) {
    return { user: null };
  }

  try {
    const decoded = verifyToken(token);
    if (!decoded || typeof decoded.sub !== 'string' || !mongoose.isValidObjectId(decoded.sub)) {
      return { error: 'Invalid authentication token.' };
    }

    const user = await User.findById(decoded.sub).select('name role').lean();
    if (!user) {
      return { error: 'User associated with this token no longer exists.' };
    }

    return {
      user: {
        id: user._id.toString(),
        name: user.name,
        role: user.role,
      },
    };
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return { error: 'Authentication token has expired.' };
    }
    return { error: 'Invalid authentication token.' };
  }
};

export const broadcastChatMessage = (chatMessage) => {
  if (!ioInstance || !chatMessage?.matchId) {
    return;
  }

  ioInstance.to(getChatRoom(chatMessage.matchId)).emit('chat:message', chatMessage);
};

export const broadcastBallCommentary = (commentaryEvent) => {
  if (!ioInstance || !commentaryEvent?.matchId) {
    return;
  }

  ioInstance.to(getMatchRoom(commentaryEvent.matchId)).emit('ball:commentary', commentaryEvent);
};

const addSubscriber = (matchId, subscriber) => {
  let set = matchSubscribers.get(matchId);
  if (!set) {
    set = new Set();
    matchSubscribers.set(matchId, set);
  }
  set.add(subscriber);
};

const removeSubscriber = (matchId, subscriber) => {
  const set = matchSubscribers.get(matchId);
  if (!set) {
    return;
  }

  set.delete(subscriber);
  if (set.size === 0) {
    matchSubscribers.delete(matchId);
  }
};

const emitIfNew = (subscriber, payload) => {
  if (subscriber.socket.disconnected) {
    return;
  }

  if (payload.seq <= subscriber.state.lastEmittedSeq) {
    return;
  }

  subscriber.state.lastEmittedSeq = payload.seq;
  subscriber.socket.emit('ball', payload);
};

/**
 * Broadcasts a persisted Ball document to all clients subscribed to its match.
 * Sockets currently executing reconnect replay buffer the event so no ball is
 * missed or duplicated during the replay-to-live handoff.
 */
export const broadcastBall = (ballDoc) => {
  if (!ioInstance || !ballDoc) {
    return 0;
  }

  const matchId = ballDoc.matchId;
  const subscribers = matchSubscribers.get(matchId);
  if (!subscribers || subscribers.size === 0) {
    return 0;
  }

  const payload = formatBallEvent(ballDoc);
  let deliveredCount = 0;

  for (const subscriber of subscribers) {
    try {
      if (subscriber.state.replaying) {
        subscriber.state.buffer.push(payload);
      } else if (payload.seq > subscriber.state.lastEmittedSeq) {
        subscriber.state.lastEmittedSeq = payload.seq;
        subscriber.socket.emit('ball', payload);
        deliveredCount += 1;
      }
    } catch (error) {
      console.error(
        `[ws] Failed to emit ball seq ${payload.seq} to socket ${subscriber.socket.id}:`,
        error.message
      );
    }
  }

  return deliveredCount;
};

const replayMissedBalls = async (matchId, since, subscriber) => {
  try {
    const missedBalls = await Ball.find({
      matchId,
      seq: { $gt: since },
    })
      .sort({ seq: 1 })
      .lean();

    if (subscriber.socket.disconnected) {
      return;
    }

    for (const ballDoc of missedBalls) {
      emitIfNew(subscriber, formatBallEvent(ballDoc));
    }
  } catch (error) {
    console.error(
      `[ws] Failed to replay balls for match "${matchId}" since seq ${since}:`,
      error.message
    );
    if (!subscriber.socket.disconnected) {
      subscriber.socket.emit('error', { error: 'Failed to replay missed deliveries.' });
    }
  } finally {
    // Synchronously drain live buffer and flip replaying=false with no await in between
    // so live broadcasts cannot interleave, duplicate, or get lost.
    if (!subscriber.socket.disconnected && subscriber.state.buffer.length > 0) {
      subscriber.state.buffer.sort((a, b) => a.seq - b.seq);
      for (const bufferedPayload of subscriber.state.buffer) {
        emitIfNew(subscriber, bufferedPayload);
      }
    }
    subscriber.state.buffer = [];
    subscriber.state.replaying = false;
  }
};

export const initializeSocketServer = (httpServer, options = {}) => {
  if (ioInstance) {
    return ioInstance;
  }

  const corsOrigins = options.corsOrigins ?? env.corsOrigins;
  const wsPath = options.path ?? WS_PATH;

  ioInstance = new Server(httpServer, {
    path: wsPath,
    cors: {
      origin: (origin, callback) => {
        if (!origin) {
          return callback(null, true);
        }

        if (corsOrigins.includes(origin)) {
          return callback(null, true);
        }

        return callback(new Error(`Origin not allowed by CORS: ${origin}`));
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  // Handshake validation for matchId and optional since query parameters
  ioInstance.use(async (socket, next) => {
    try {
      const parsedMatchId = parseMatchId(socket.handshake.query?.matchId);
      if (parsedMatchId.error) {
        return next(new Error(parsedMatchId.error));
      }

      const parsedSince = parseSince(socket.handshake.query?.since);
      if (parsedSince.error) {
        return next(new Error(parsedSince.error));
      }

      const { match, error } = await resolveSocketMatch(parsedMatchId.value);
      if (error) {
        return next(new Error(error));
      }

      const authResult = await resolveSocketUser(socket.handshake);
      if (authResult.error) {
        return next(new Error(authResult.error));
      }

      socket.data.matchId = match.matchId;
      socket.data.since = parsedSince.value;
      socket.data.user = authResult.user;
      return next();
    } catch (error) {
      return next(new Error(error.message || 'Invalid WebSocket connection parameters.'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const matchId = socket.data.matchId;
    const since = socket.data.since;
    const room = getMatchRoom(matchId);
    const chatRoom = getChatRoom(matchId);

    const subscriber = {
      socket,
      state: {
        replaying: since !== null,
        lastEmittedSeq: since ?? -1,
        buffer: [],
      },
    };

    // Subscribe BEFORE starting async DB replay so no live ball can slip through the gap
    addSubscriber(matchId, subscriber);
    socket.join(room);
    socket.join(chatRoom);

    socket.on('chat:send', async (payload = {}, ack) => {
      const reply = (response) => {
        if (typeof ack === 'function') {
          ack(response);
        }
      };

      try {
        if (!socket.data.user) {
          const errPayload = {
            error: 'Authentication required to send chat messages.',
            statusCode: 401,
            code: 'UNAUTHORIZED',
          };
          socket.emit('chat:error', errPayload);
          return reply({ ok: false, ...errPayload });
        }

        if (
          payload?.matchId !== undefined &&
          String(payload.matchId).trim().toLowerCase() !== matchId
        ) {
          const errPayload = {
            error: 'Cannot send messages to a different match room.',
            statusCode: 403,
            code: 'FORBIDDEN_ROOM',
          };
          socket.emit('chat:error', errPayload);
          return reply({ ok: false, ...errPayload });
        }

        const savedMessage = await sendChatMessage({
          user: socket.data.user,
          matchId,
          message: payload?.message,
          clientMessageId: payload?.clientMessageId,
        });

        return reply({ ok: true, message: savedMessage });
      } catch (error) {
        const errPayload = {
          error: error.message || 'Failed to send chat message.',
          statusCode: error.statusCode || 500,
          code: error.code || 'CHAT_ERROR',
          ...(error.retryAfterMs !== undefined ? { retryAfterMs: error.retryAfterMs } : {}),
        };
        socket.emit('chat:error', errPayload);
        return reply({ ok: false, ...errPayload });
      }
    });

    socket.on('disconnect', () => {
      removeSubscriber(matchId, subscriber);
    });

    if (since !== null) {
      void replayMissedBalls(matchId, since, subscriber);
    }
  });

  unsubscribeBallListener = onBallPersisted(broadcastBall);
  unsubscribeChatListener = onChatMessage(broadcastChatMessage);
  unsubscribeCommentaryListener = onBallCommentary(broadcastBallCommentary);

  console.log(`[ws] Socket.IO server attached on path "${wsPath}"`);
  return ioInstance;
};

export const closeSocketServer = async () => {
  if (unsubscribeBallListener) {
    unsubscribeBallListener();
    unsubscribeBallListener = null;
  }

  if (unsubscribeChatListener) {
    unsubscribeChatListener();
    unsubscribeChatListener = null;
  }

  if (unsubscribeCommentaryListener) {
    unsubscribeCommentaryListener();
    unsubscribeCommentaryListener = null;
  }

  matchSubscribers.clear();

  if (!ioInstance) {
    return;
  }

  const instanceToClose = ioInstance;
  ioInstance = null;

  await new Promise((resolve) => {
    instanceToClose.close(() => resolve());
  });
};

export const getSocketStats = () => {
  const rooms = {};
  let totalSubscribers = 0;

  for (const [matchId, subscribers] of matchSubscribers.entries()) {
    rooms[matchId] = subscribers.size;
    totalSubscribers += subscribers.size;
  }

  return {
    initialized: Boolean(ioInstance),
    totalSubscribers,
    rooms,
  };
};
