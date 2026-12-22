import mongoose from 'mongoose';
import { Ball } from '../models/Ball.js';
import { Prediction } from '../models/Prediction.js';
import { onBallPersisted } from './ballEvents.js';
import { BALLS_PER_OVER, isLegalDelivery } from './scoreEngine.js';

export const POINTS_PER_CORRECT_PREDICTION = 10;

let unsubscribeListener = null;

export const getBucketForRuns = (totalRuns) => {
  if (totalRuns <= 5) {
    return '0-5';
  }
  if (totalRuns <= 10) {
    return '6-10';
  }
  return '11+';
};

/**
 * Calculates actual runs scored in an over from persisted Ball documents (including extras).
 * An over is only considered complete when 6 legal deliveries are recorded.
 */
export const calculateCompletedOverRuns = async ({ matchId, cycle, innings, over }) => {
  const balls = await Ball.find({ matchId, cycle, innings, over })
    .select('runs extras extraType')
    .lean();

  let legalBalls = 0;
  let actualRuns = 0;

  for (const ball of balls) {
    actualRuns += (ball.runs || 0) + (ball.extras || 0);
    if (isLegalDelivery(ball.extraType)) {
      legalBalls += 1;
    }
  }

  if (legalBalls < BALLS_PER_OVER) {
    return {
      completed: false,
      legalBalls,
      actualRuns: null,
      winningBucket: null,
    };
  }

  return {
    completed: true,
    legalBalls,
    actualRuns,
    winningBucket: getBucketForRuns(actualRuns),
  };
};

/**
 * Idempotently scores all unscored predictions for a completed over.
 * Uses { isScored: false } filter so retries or restarts never award duplicate points.
 */
export const scoreOverPredictions = async ({ matchId, cycle, innings, over }) => {
  const hasUnscored = await Prediction.exists({
    matchId,
    cycle,
    innings,
    over,
    isScored: false,
  });

  if (!hasUnscored) {
    return { scoredCount: 0, correctCount: 0, skipped: 'no_unscored_predictions' };
  }

  const outcome = await calculateCompletedOverRuns({ matchId, cycle, innings, over });
  if (!outcome.completed) {
    return { scoredCount: 0, correctCount: 0, skipped: 'incomplete_over' };
  }

  const baseFilter = { matchId, cycle, innings, over, isScored: false };

  const [correctRes, incorrectRes] = await Promise.all([
    Prediction.updateMany(
      { ...baseFilter, bucket: outcome.winningBucket },
      {
        $set: {
          isScored: true,
          actualRuns: outcome.actualRuns,
          points: POINTS_PER_CORRECT_PREDICTION,
        },
      }
    ),
    Prediction.updateMany(
      { ...baseFilter, bucket: { $ne: outcome.winningBucket } },
      {
        $set: {
          isScored: true,
          actualRuns: outcome.actualRuns,
          points: 0,
        },
      }
    ),
  ]);

  const correctCount = correctRes.modifiedCount || 0;
  const incorrectCount = incorrectRes.modifiedCount || 0;

  return {
    scoredCount: correctCount + incorrectCount,
    correctCount,
    actualRuns: outcome.actualRuns,
    winningBucket: outcome.winningBucket,
    skipped: null,
  };
};

/**
 * Scans any pending unscored predictions (e.g. after server restart) and scores
 * any overs that are already completed in MongoDB.
 */
export const reconcileUnscoredPredictions = async () => {
  if (mongoose.connection.readyState !== 1) {
    return 0;
  }

  const pendingOvers = await Prediction.aggregate([
    { $match: { isScored: false } },
    {
      $group: {
        _id: {
          matchId: '$matchId',
          cycle: '$cycle',
          innings: '$innings',
          over: '$over',
        },
      },
    },
  ]);

  let totalScored = 0;

  for (const entry of pendingOvers) {
    const { matchId, cycle, innings, over } = entry._id;
    const result = await scoreOverPredictions({ matchId, cycle, innings, over });
    totalScored += result.scoredCount;
  }

  return totalScored;
};

const handleBallPersisted = (ball) => {
  if (!ball || !isLegalDelivery(ball.extraType) || ball.ball !== BALLS_PER_OVER) {
    return;
  }

  scoreOverPredictions({
    matchId: ball.matchId,
    cycle: ball.cycle,
    innings: ball.innings,
    over: ball.over,
  }).catch((error) => {
    console.error(
      `[predictions] Failed to score over ${ball.over} (match=${ball.matchId}, cycle=${ball.cycle}, inn=${ball.innings}):`,
      error.message
    );
  });
};

export const initializePredictionScoring = async () => {
  if (unsubscribeListener) {
    return;
  }

  unsubscribeListener = onBallPersisted(handleBallPersisted);

  try {
    const reconciled = await reconcileUnscoredPredictions();
    if (reconciled > 0) {
      console.log(`[predictions] Reconciled ${reconciled} pending prediction(s) on startup.`);
    }
  } catch (error) {
    console.error('[predictions] Startup reconciliation error:', error.message);
  }
};

export const stopPredictionScoring = () => {
  if (unsubscribeListener) {
    unsubscribeListener();
    unsubscribeListener = null;
  }
};

/**
 * Returns ranked leaderboard entries for a specific match and cycle.
 * Excludes private user fields (email, password).
 */
export const getMatchLeaderboard = async ({ matchId, cycle }) => {
  const rows = await Prediction.aggregate([
    {
      $match: {
        matchId,
        cycle,
        isScored: true,
      },
    },
    {
      $group: {
        _id: '$user',
        totalPoints: { $sum: '$points' },
        correctPredictions: {
          $sum: { $cond: [{ $gt: ['$points', 0] }, 1, 0] },
        },
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        pipeline: [{ $project: { _id: 0, name: 1 } }],
        as: 'user',
      },
    },
    { $unwind: '$user' },
    {
      $sort: {
        totalPoints: -1,
        correctPredictions: -1,
        'user.name': 1,
      },
    },
    {
      $project: {
        _id: 0,
        name: '$user.name',
        totalPoints: 1,
        correctPredictions: 1,
      },
    },
  ]);

  return rows.map((row, index) => ({
    rank: index + 1,
    name: row.name,
    totalPoints: row.totalPoints,
    correctPredictions: row.correctPredictions,
  }));
};
