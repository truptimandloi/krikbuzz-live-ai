import mongoose from 'mongoose';
import { Ball } from '../models/Ball.js';
import { Match, MATCH_ID_REGEX } from '../models/Match.js';
import { Prediction, PREDICTION_BUCKETS } from '../models/Prediction.js';
import { getMatchLeaderboard } from '../services/predictionService.js';
import { DEFAULT_MAX_OVERS } from '../services/scoreEngine.js';
import { AppError } from '../utils/AppError.js';

const POSITIVE_INT_REGEX = /^[1-9]\d*$/;

const resolveMatch = async (rawId) => {
  const trimmedId = typeof rawId === 'string' ? rawId.trim() : '';
  if (!trimmedId) {
    throw new AppError('Match ID is required.', 400);
  }

  const normalizedMatchId = trimmedId.toLowerCase();
  if (MATCH_ID_REGEX.test(normalizedMatchId)) {
    const matchByMatchId = await Match.findOne({ matchId: normalizedMatchId });
    if (matchByMatchId) {
      return matchByMatchId;
    }
  }

  if (mongoose.isValidObjectId(trimmedId)) {
    const matchByObjectId = await Match.findById(trimmedId);
    if (matchByObjectId) {
      return matchByObjectId;
    }
  }

  throw new AppError(`Match not found: ${trimmedId}`, 404);
};

const parseCycleParam = (rawCycle, defaultCycle) => {
  if (rawCycle === undefined) {
    return defaultCycle;
  }

  if (Array.isArray(rawCycle)) {
    throw new AppError('Query parameter "cycle" must be provided only once.', 400);
  }

  if (typeof rawCycle !== 'string' || !POSITIVE_INT_REGEX.test(rawCycle.trim())) {
    throw new AppError('Query parameter "cycle" must be a positive integer.', 400);
  }

  const parsed = Number(rawCycle.trim());
  if (!Number.isSafeInteger(parsed)) {
    throw new AppError('Query parameter "cycle" exceeds safe integer range.', 400);
  }

  return parsed;
};

const validatePredictionBody = (body = {}) => {
  const { innings, over, bucket } = body;

  if (!Number.isInteger(innings) || (innings !== 1 && innings !== 2)) {
    throw new AppError('Field "innings" must be 1 or 2.', 400);
  }

  if (!Number.isInteger(over) || over < 0 || over >= DEFAULT_MAX_OVERS) {
    throw new AppError(
      `Field "over" must be an integer between 0 and ${DEFAULT_MAX_OVERS - 1}.`,
      400
    );
  }

  if (typeof bucket !== 'string' || !PREDICTION_BUCKETS.includes(bucket)) {
    throw new AppError('Field "bucket" must be one of "0-5", "6-10", or "11+".', 400);
  }

  return { innings, over, bucket };
};

export const submitPrediction = async (req, res) => {
  const match = await resolveMatch(req.params.id);

  if (match.status === 'completed') {
    throw new AppError('Predictions are closed for a completed match.', 400);
  }

  const { innings, over, bucket } = validatePredictionBody(req.body);
  const activeCycle = match.cycle;

  // Reject predictions for already-completed innings
  if (innings < match.currentInnings) {
    throw new AppError(`Innings ${innings} has already completed.`, 400);
  }

  // Reject predictions for completed or already-started overs (any ball, including extras)
  if (innings === match.currentInnings) {
    if (Math.floor(match.overs) > over) {
      throw new AppError(`Over ${over} in innings ${innings} has already completed.`, 400);
    }

    const overStarted = await Ball.exists({
      matchId: match.matchId,
      cycle: activeCycle,
      innings,
      over,
    });

    if (overStarted) {
      throw new AppError(`Over ${over} in innings ${innings} has already started.`, 400);
    }
  }

  const existingPrediction = await Prediction.exists({
    user: req.user.id,
    matchId: match.matchId,
    cycle: activeCycle,
    innings,
    over,
  });

  if (existingPrediction) {
    throw new AppError('You have already submitted a prediction for this over.', 409);
  }

  try {
    const prediction = await Prediction.create({
      user: req.user.id,
      matchId: match.matchId,
      cycle: activeCycle,
      innings,
      over,
      bucket,
      points: 0,
      isScored: false,
      actualRuns: null,
    });

    res.status(201).json({
      prediction,
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('You have already submitted a prediction for this over.', 409);
    }
    throw error;
  }
};

export const getLeaderboard = async (req, res) => {
  const match = await resolveMatch(req.params.id);
  const targetCycle = parseCycleParam(req.query.cycle, match.cycle);

  const leaderboard = await getMatchLeaderboard({
    matchId: match.matchId,
    cycle: targetCycle,
  });

  res.status(200).json({
    matchId: match.matchId,
    cycle: targetCycle,
    leaderboard,
  });
};
