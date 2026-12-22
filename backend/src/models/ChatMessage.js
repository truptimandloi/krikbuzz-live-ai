import mongoose from 'mongoose';
import { MATCH_ID_REGEX } from './Match.js';

export const CHAT_MESSAGE_MAX_LENGTH = 500;

const chatMessageSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'user reference is required.'],
    },
    userName: {
      type: String,
      required: [true, 'userName is required.'],
      trim: true,
      maxlength: [100, 'userName must not exceed 100 characters.'],
    },
    matchId: {
      type: String,
      required: [true, 'matchId is required.'],
      trim: true,
      lowercase: true,
      match: [
        MATCH_ID_REGEX,
        'matchId may only contain lowercase letters, numbers, hyphens, and underscores.',
      ],
    },
    message: {
      type: String,
      required: [true, 'message is required.'],
      trim: true,
      minlength: [1, 'message cannot be empty.'],
      maxlength: [
        CHAT_MESSAGE_MAX_LENGTH,
        `message must not exceed ${CHAT_MESSAGE_MAX_LENGTH} characters.`,
      ],
    },
    clientMessageId: {
      type: String,
      trim: true,
      maxlength: [100, 'clientMessageId must not exceed 100 characters.'],
      default: undefined,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.clientMessageId;
        return ret;
      },
    },
  }
);

chatMessageSchema.index({ matchId: 1, createdAt: -1 });
chatMessageSchema.index({ user: 1, createdAt: -1 });
// Enforce idempotency when clients supply a clientMessageId
chatMessageSchema.index(
  { user: 1, matchId: 1, clientMessageId: 1 },
  {
    unique: true,
    partialFilterExpression: { clientMessageId: { $type: 'string' } },
  }
);

export const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema);
