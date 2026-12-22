import mongoose from 'mongoose';
import { MATCH_ID_REGEX } from './Match.js';

export const PREDICTION_BUCKETS = Object.freeze(['0-5', '6-10', '11+']);

const isInteger = (value) => Number.isInteger(value);

const predictionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'user reference is required.'],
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
      required: [true, 'cycle is required.'],
      min: [1, 'cycle must be at least 1.'],
      validate: {
        validator: isInteger,
        message: 'cycle must be an integer.',
      },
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
      required: [true, 'over is required.'],
      min: [0, 'over cannot be negative.'],
      validate: {
        validator: isInteger,
        message: 'over must be an integer.',
      },
    },
    bucket: {
      type: String,
      required: [true, 'bucket is required.'],
      enum: {
        values: PREDICTION_BUCKETS,
        message: 'bucket must be one of "0-5", "6-10", or "11+".',
      },
    },
    points: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'points cannot be negative.'],
      validate: {
        validator: isInteger,
        message: 'points must be an integer.',
      },
    },
    isScored: {
      type: Boolean,
      required: true,
      default: false,
    },
    actualRuns: {
      type: Number,
      default: null,
      validate: {
        validator: (value) => value === null || (Number.isInteger(value) && value >= 0),
        message: 'actualRuns must be null or a non-negative integer.',
      },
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

// Prevent duplicate predictions by the same user for the same match, cycle, innings, and over
predictionSchema.index(
  { user: 1, matchId: 1, cycle: 1, innings: 1, over: 1 },
  { unique: true }
);
predictionSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1, isScored: 1 });
predictionSchema.index({ matchId: 1, cycle: 1, isScored: 1, user: 1 });

export const Prediction = mongoose.model('Prediction', predictionSchema);
