import mongoose from 'mongoose';

export const MATCH_STATUSES = Object.freeze(['upcoming', 'live', 'completed']);
export const MATCH_ID_REGEX = /^[a-z0-9_-]+$/;

const isInteger = (value) => Number.isInteger(value);

const isValidCricketOvers = (value) => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return false;
  }

  const wholeOvers = Math.floor(value);
  const ballsPart = Math.round((value - wholeOvers) * 10);
  const reconstructed = Number((wholeOvers + ballsPart / 10).toFixed(4));

  return ballsPart >= 0 && ballsPart <= 5 && Math.abs(reconstructed - value) < 1e-6;
};

const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Team name is required.'],
      trim: true,
      minlength: [2, 'Team name must be at least 2 characters long.'],
      maxlength: [100, 'Team name must not exceed 100 characters.'],
    },
    shortCode: {
      type: String,
      required: [true, 'Team short code is required.'],
      trim: true,
      uppercase: true,
      minlength: [2, 'Team short code must be at least 2 characters long.'],
      maxlength: [5, 'Team short code must not exceed 5 characters.'],
    },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: [true, 'matchId is required.'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [
        MATCH_ID_REGEX,
        'matchId may only contain lowercase letters, numbers, hyphens, and underscores.',
      ],
    },
    teamA: {
      type: teamSchema,
      required: [true, 'teamA is required.'],
    },
    teamB: {
      type: teamSchema,
      required: [true, 'teamB is required.'],
    },
    venue: {
      type: String,
      required: [true, 'Venue is required.'],
      trim: true,
      maxlength: [200, 'Venue must not exceed 200 characters.'],
    },
    status: {
      type: String,
      enum: {
        values: MATCH_STATUSES,
        message: 'Status must be upcoming, live, or completed.',
      },
      default: 'upcoming',
      required: true,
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
    currentInnings: {
      type: Number,
      enum: {
        values: [1, 2],
        message: 'currentInnings must be 1 or 2.',
      },
      default: 1,
      required: true,
    },
    battingTeam: {
      type: String,
      required: [true, 'battingTeam is required.'],
      trim: true,
      uppercase: true,
    },
    bowlingTeam: {
      type: String,
      required: [true, 'bowlingTeam is required.'],
      trim: true,
      uppercase: true,
    },
    totalRuns: {
      type: Number,
      default: 0,
      min: [0, 'totalRuns cannot be negative.'],
      validate: {
        validator: isInteger,
        message: 'totalRuns must be an integer.',
      },
    },
    wickets: {
      type: Number,
      default: 0,
      min: [0, 'wickets cannot be negative.'],
      max: [10, 'wickets cannot exceed 10.'],
      validate: {
        validator: isInteger,
        message: 'wickets must be an integer.',
      },
    },
    overs: {
      type: Number,
      default: 0,
      min: [0, 'overs cannot be negative.'],
      validate: {
        validator: isValidCricketOvers,
        message: 'overs must be a valid cricket over value (decimal part .0 to .5).',
      },
    },
    target: {
      type: Number,
      default: null,
      validate: {
        validator: (value) => value === null || (Number.isInteger(value) && value >= 1),
        message: 'target must be null or a positive integer.',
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

matchSchema.index({ status: 1, createdAt: -1 });

matchSchema.pre('validate', function validateTeams() {
  if (!this.teamA || !this.teamB) {
    return;
  }

  const codeA = this.teamA.shortCode?.toUpperCase();
  const codeB = this.teamB.shortCode?.toUpperCase();

  if (codeA && codeB && codeA === codeB) {
    this.invalidate('teamB.shortCode', 'teamA and teamB must have different short codes.');
  }

  const validCodes = new Set([codeA, codeB].filter(Boolean));

  if (this.battingTeam && validCodes.size > 0 && !validCodes.has(this.battingTeam.toUpperCase())) {
    this.invalidate('battingTeam', 'battingTeam must match teamA or teamB shortCode.');
  }

  if (this.bowlingTeam && validCodes.size > 0 && !validCodes.has(this.bowlingTeam.toUpperCase())) {
    this.invalidate('bowlingTeam', 'bowlingTeam must match teamA or teamB shortCode.');
  }

  if (
    this.battingTeam &&
    this.bowlingTeam &&
    this.battingTeam.toUpperCase() === this.bowlingTeam.toUpperCase()
  ) {
    this.invalidate('bowlingTeam', 'battingTeam and bowlingTeam must be different.');
  }
});

export const Match = mongoose.model('Match', matchSchema);
