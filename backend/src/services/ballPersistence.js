import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { emitBallPersisted } from './ballEvents.js';
import { applyBallToState, replayMatchState, stateToMatchUpdate } from './scoreEngine.js';

export const loadMatchContext = async (matchId, options = {}) => {
  const match = await Match.findOne({ matchId });
  if (!match) {
    return null;
  }

  const balls = await Ball.find({ matchId: match.matchId }).sort({ seq: 1 }).lean();
  const state = replayMatchState(match, balls, options);

  return { match, balls, state };
};

export const syncMatchDocument = async (matchId, state) =>
  Match.findOneAndUpdate(
    { matchId },
    { $set: stateToMatchUpdate(state) },
    { returnDocument: 'after', runValidators: true }
  );

export const matchNeedsSync = (match, state) => {
  const expected = stateToMatchUpdate(state);
  return (
    match.status !== expected.status ||
    match.cycle !== expected.cycle ||
    match.currentInnings !== expected.currentInnings ||
    match.battingTeam !== expected.battingTeam ||
    match.bowlingTeam !== expected.bowlingTeam ||
    match.totalRuns !== expected.totalRuns ||
    match.wickets !== expected.wickets ||
    match.overs !== expected.overs ||
    match.target !== expected.target
  );
};

/**
 * Persists a single delivery and updates the Match score consistently.
 * Ball is written first with the unique (matchId, seq) constraint so a duplicate
 * sequence never corrupts the Match score.
 */
export const persistNextDelivery = async (match, state, outcome, options = {}) => {
  const { nextState, ballFields } = applyBallToState(
    state,
    {
      ...outcome,
      match: match._id,
    },
    {
      ...options,
      teamA: match.teamA,
      teamB: match.teamB,
    }
  );

  const savedBall = await Ball.create(ballFields);

  try {
    const updatedMatch = await syncMatchDocument(match.matchId, nextState);
    // Broadcast only after both Ball persistence and Match score sync succeed
    emitBallPersisted(savedBall);
    return {
      ball: savedBall,
      match: updatedMatch,
      state: nextState,
      matchSynced: true,
    };
  } catch (syncError) {
    // Surface sync failure so the caller resynchronizes Match from Ball stream before next tick
    syncError.ballPersisted = true;
    syncError.savedBall = savedBall;
    syncError.nextState = nextState;
    throw syncError;
  }
};
