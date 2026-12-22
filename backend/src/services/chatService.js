import mongoose from 'mongoose';
import { ChatMessage, CHAT_MESSAGE_MAX_LENGTH } from '../models/ChatMessage.js';
import { Match, MATCH_ID_REGEX } from '../models/Match.js';
import { AppError } from '../utils/AppError.js';
import { emitChatMessage } from './chatEvents.js';
import { consumeChatRateLimit } from './chatRateLimiter.js';
import { moderateChatMessage } from './moderationService.js';

const DEFAULT_HISTORY_LIMIT = 50;
const MAX_HISTORY_LIMIT = 100;
const DUPLICATE_TEXT_WINDOW_MS = 5000;

const createCodedError = (message, statusCode, code, extra = {}) => {
  const err = new AppError(message, statusCode);
  err.code = code;
  Object.assign(err, extra);
  return err;
};

export const resolveChatMatch = async (rawId) => {
  const trimmedId = typeof rawId === 'string' ? rawId.trim() : '';
  if (!trimmedId) {
    throw createCodedError('Match ID is required.', 400, 'INVALID_MATCH_ID');
  }

  const normalizedMatchId = trimmedId.toLowerCase();
  if (MATCH_ID_REGEX.test(normalizedMatchId)) {
    const matchByMatchId = await Match.findOne({ matchId: normalizedMatchId })
      .select('matchId status')
      .lean();
    if (matchByMatchId) {
      return matchByMatchId;
    }
  }

  if (mongoose.isValidObjectId(trimmedId)) {
    const matchByObjectId = await Match.findById(trimmedId).select('matchId status').lean();
    if (matchByObjectId) {
      return matchByObjectId;
    }
  }

  throw createCodedError(`Match not found: ${trimmedId}`, 404, 'MATCH_NOT_FOUND');
};

export const formatChatMessage = (doc) => {
  const plain = doc && typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc };

  if (plain._id) {
    plain.id = plain._id.toString();
    delete plain._id;
  }

  if (plain.user && typeof plain.user !== 'string') {
    plain.user = plain.user.toString();
  }

  delete plain.__v;
  delete plain.clientMessageId;

  return {
    id: plain.id,
    user: plain.user,
    userName: plain.userName,
    matchId: plain.matchId,
    message: plain.message,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
};

const validateMessageInput = (message, clientMessageId) => {
  if (typeof message !== 'string') {
    throw createCodedError('Message must be a non-empty string.', 400, 'INVALID_MESSAGE');
  }

  const trimmedMessage = message.trim();
  if (trimmedMessage.length === 0) {
    throw createCodedError('Message cannot be empty.', 400, 'INVALID_MESSAGE');
  }

  if (trimmedMessage.length > CHAT_MESSAGE_MAX_LENGTH) {
    throw createCodedError(
      `Message must not exceed ${CHAT_MESSAGE_MAX_LENGTH} characters.`,
      400,
      'INVALID_MESSAGE'
    );
  }

  let normalizedClientId;
  if (clientMessageId !== undefined && clientMessageId !== null) {
    if (typeof clientMessageId !== 'string' || clientMessageId.trim().length === 0) {
      throw createCodedError(
        'clientMessageId must be a non-empty string when provided.',
        400,
        'INVALID_CLIENT_MESSAGE_ID'
      );
    }

    normalizedClientId = clientMessageId.trim();
    if (normalizedClientId.length > 100) {
      throw createCodedError(
        'clientMessageId must not exceed 100 characters.',
        400,
        'INVALID_CLIENT_MESSAGE_ID'
      );
    }
  }

  return {
    message: trimmedMessage,
    clientMessageId: normalizedClientId,
  };
};

const checkDuplicateMessage = async ({ userId, matchId, message, clientMessageId }) => {
  if (clientMessageId) {
    const duplicateById = await ChatMessage.exists({
      user: userId,
      matchId,
      clientMessageId,
    });
    if (duplicateById) {
      throw createCodedError('Duplicate message detected.', 409, 'DUPLICATE_MESSAGE');
    }
  }

  const recentCutoff = new Date(Date.now() - DUPLICATE_TEXT_WINDOW_MS);
  const duplicateByText = await ChatMessage.exists({
    user: userId,
    matchId,
    message,
    createdAt: { $gte: recentCutoff },
  });

  if (duplicateByText) {
    throw createCodedError(
      'Duplicate message detected. Please avoid sending the same message repeatedly.',
      409,
      'DUPLICATE_MESSAGE'
    );
  }
};

export const sendChatMessage = async ({
  user,
  matchId: rawMatchId,
  message: rawMessage,
  clientMessageId: rawClientMessageId,
}) => {
  if (!user || !user.id) {
    throw createCodedError(
      'Authentication required to send chat messages.',
      401,
      'UNAUTHORIZED'
    );
  }

  const { message, clientMessageId } = validateMessageInput(rawMessage, rawClientMessageId);
  const match = await resolveChatMatch(rawMatchId);

  await checkDuplicateMessage({
    userId: user.id,
    matchId: match.matchId,
    message,
    clientMessageId,
  });

  // Enforce 5 messages per user per 10 seconds across both REST and WebSocket
  const rateLimit = consumeChatRateLimit(user.id);
  if (!rateLimit.allowed) {
    throw createCodedError(
      'Rate limit exceeded. Maximum 5 messages per 10 seconds.',
      429,
      'RATE_LIMITED',
      { retryAfterMs: rateLimit.retryAfterMs }
    );
  }

  const moderation = await moderateChatMessage(message);
  if (!moderation.allowed) {
    throw createCodedError(
      moderation.reason || 'Message rejected by moderation policy.',
      422,
      'MODERATION_REJECTED'
    );
  }

  try {
    const doc = await ChatMessage.create({
      user: user.id,
      userName: user.name,
      matchId: match.matchId,
      message,
      ...(clientMessageId ? { clientMessageId } : {}),
    });

    const formatted = formatChatMessage(doc);
    emitChatMessage(formatted);
    return formatted;
  } catch (error) {
    if (error?.code === 11000) {
      throw createCodedError('Duplicate message detected.', 409, 'DUPLICATE_MESSAGE');
    }
    throw error;
  }
};

export const parseChatLimit = (rawLimit) => {
  if (rawLimit === undefined) {
    return DEFAULT_HISTORY_LIMIT;
  }

  if (Array.isArray(rawLimit) || typeof rawLimit !== 'string' || !/^[1-9]\d*$/.test(rawLimit.trim())) {
    throw createCodedError(
      `Query parameter "limit" must be an integer between 1 and ${MAX_HISTORY_LIMIT}.`,
      400,
      'INVALID_LIMIT'
    );
  }

  const parsed = Number(rawLimit.trim());
  if (!Number.isSafeInteger(parsed) || parsed > MAX_HISTORY_LIMIT) {
    throw createCodedError(
      `Query parameter "limit" must be an integer between 1 and ${MAX_HISTORY_LIMIT}.`,
      400,
      'INVALID_LIMIT'
    );
  }

  return parsed;
};

export const getChatMessages = async ({ matchId: rawMatchId, limit = DEFAULT_HISTORY_LIMIT }) => {
  const match = await resolveChatMatch(rawMatchId);

  const docs = await ChatMessage.find({ matchId: match.matchId })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .lean();

  // Return chronologically (oldest -> newest)
  const messages = docs.reverse().map(formatChatMessage);

  return {
    matchId: match.matchId,
    messages,
  };
};
