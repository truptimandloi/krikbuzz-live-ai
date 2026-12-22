import mongoose from 'mongoose';
import { MATCH_ID_REGEX } from './Match.js';

export const EXTRA_TYPES = Object.freeze([
  'none',
  'wide',
  'no-ball',
  'bye',
  'leg-bye',
  'penalty',
]);

export const WICKET_KINDS = Object.freeze([
  'none',
  'bowled',
  'caught',
  'lbw',
  'run-out',
  'stumped',
  'hit-wicket',
]);

const isInteger = (value) => Number.isInteger(value);

const wicketSchema = new mongoose.Schema(
  {
    isWicket: {
      type: Boolean,
      default: false,
      required: true,
    },
    kind: {
      type: String,
      enum: {
        values: WICKET_KINDS,
        message: 'Invalid wicket kind.',
      },
      default: 'none',
    },
    playerOut: {
      type: String,
      trim: true,
      maxlength: [100, 'playerOut must not exceed 100 characters.'],
      default: '',
    },
    fielder: {
      type: String,
      trim: true,
      maxlength: [100, 'fielder must not exceed 100 characters.'],
      default: '',
    },
  },
  { _id: false }
);

const ballSchema = new mongoose.Schema(
  {
    match: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: [true, 'match reference is required.'],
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
    cycle: {
      type: Number,
      default: 1,
      min: [1, 'cycle must be at least 1.'],
      validate: {
        validator: isInteger,
        message: 'cycle must be an integer.',
      },
      required: true,
    },
    innings: {
      type: Number,
      required: [true, 'innings is required.'],
      enum: {
        values: [1, 2],
        message: 'innings must be 1 or 2.',
      },
    },
    over: {
      type: Number,
      required: [true, 'over number is required.'],
      min: [0, 'over cannot be negative.'],
      validate: {
        validator: isInteger,
        message: 'over must be an integer.',
      },
    },
    ball: {
      type: Number,
      required: [true, 'ball number is required.'],
      min: [1, 'ball must be at least 1.'],
      validate: {
        validator: isInteger,
        message: 'ball must be an integer.',
      },
    },
    seq: {
      type: Number,
      required: [true, 'seq is required.'],
      min: [1, 'seq must be at least 1.'],
      validate: {
        validator: isInteger,
        message: 'seq must be an integer.',
      },
    },
    batsman: {
      type: String,
      required: [true, 'batsman is required.'],
      trim: true,
      maxlength: [100, 'batsman must not exceed 100 characters.'],
    },
    bowler: {
      type: String,
      required: [true, 'bowler is required.'],
      trim: true,
      maxlength: [100, 'bowler must not exceed 100 characters.'],
    },
    runs: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'runs cannot be negative.'],
      max: [7, 'runs cannot exceed 7.'],
      validate: {
        validator: isInteger,
        message: 'runs must be an integer.',
      },
    },
    extras: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'extras cannot be negative.'],
      validate: {
        validator: isInteger,
        message: 'extras must be an integer.',
      },
    },
    extraType: {
      type: String,
      enum: {
        values: EXTRA_TYPES,
        message: 'Invalid extraType.',
      },
      default: 'none',
      required: true,
    },
    wicket: {
      type: wicketSchema,
      default: () => ({}),
    },
    deliveryType: {
      type: String,
      required: [true, 'deliveryType is required.'],
      trim: true,
      maxlength: [50, 'deliveryType must not exceed 50 characters.'],
    },
    commentary: {
      type: String,
      required: [true, 'commentary is required.'],
      trim: true,
      maxlength: [500, 'commentary must not exceed 500 characters.'],
    },
    commentarySource: {
      type: String,
      enum: {
        values: ['default', 'ai', 'fallback'],
        message: 'commentarySource must be default, ai, or fallback.',
      },
      default: 'default',
      required: true,
    },
    commentaryStatus: {
      type: String,
      enum: {
        values: ['pending', 'generated', 'fallback'],
        message: 'commentaryStatus must be pending, generated, or fallback.',
      },
      default: 'pending',
      required: true,
    },
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Enforce unique globally increasing sequence number per match and speed up sorted feeds
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, cycle: 1, seq: 1 });
ballSchema.index({ matchId: 1, innings: 1, seq: 1 });
ballSchema.index({ match: 1, seq: 1 });

export const Ball = mongoose.model('Ball', ballSchema);
