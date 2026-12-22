import { Ball } from '../models/Ball.js';
import {
  applyBallToState,
  createInitialMatchState,
  DEFAULT_MAX_OVERS,
  formatOvers,
} from './scoreEngine.js';

const buildSnapshotState = (stateBefore, nextState, ball) => {
  // On the exact ball that finishes innings 1, show the final innings 1 scoreboard
  // instead of jumping to 0/0 of innings 2 before innings 2's first ball.
  const endedInnings1 =
    stateBefore.currentInnings === 1 && nextState.currentInnings === 2;

  if (endedInnings1) {
    const ballRuns = (ball.runs || 0) + (ball.extras || 0);
    const legal = ball.extraType !== 'wide' && ball.extraType !== 'no-ball';
    const finalLegalBalls = stateBefore.legalBalls + (legal ? 1 : 0);
    const finalWickets = stateBefore.wickets + (ball.wicket?.isWicket ? 1 : 0);

    return {
      cycle: stateBefore.cycle,
      innings: 1,
      battingTeam: stateBefore.battingTeam,
      bowlingTeam: stateBefore.bowlingTeam,
      totalRuns: stateBefore.totalRuns + ballRuns,
      wickets: finalWickets,
      overs: formatOvers(finalLegalBalls),
      target: nextState.target,
      striker: stateBefore.striker,
      nonStriker: stateBefore.nonStriker,
      currentBowler: stateBefore.currentBowler,
      inningsComplete: true,
      cycleComplete: false,
    };
  }

  return {
    cycle: nextState.cycle,
    innings: nextState.currentInnings,
    battingTeam: nextState.battingTeam,
    bowlingTeam: nextState.bowlingTeam,
    totalRuns: nextState.totalRuns,
    wickets: nextState.wickets,
    overs: nextState.overs,
    target: nextState.target,
    striker: nextState.striker,
    nonStriker: nextState.nonStriker,
    currentBowler: nextState.currentBowler,
    inningsComplete: nextState.isCycleComplete,
    cycleComplete: nextState.isCycleComplete,
  };
};

/**
 * Reconstructs exact historical scoreboard snapshots for a match using the
 * existing backend scoreEngine. Supports incremental reads via `since`.
 */
export const buildMatchRewindSnapshots = async (
  match,
  { since = null, cycle = null, maxOvers = DEFAULT_MAX_OVERS } = {}
) => {
  const balls = await Ball.find({ matchId: match.matchId }).sort({ seq: 1 }).lean();
  const continuous =
    match.matchId === 'demo' || balls.some((b) => (b.cycle ?? 1) > 1);

  const seedMatch =
    balls.length > 0
      ? {
          matchId: match.matchId,
          teamA: match.teamA,
          teamB: match.teamB,
          status: 'live',
          currentInnings: match.currentInnings,
          battingTeam: match.battingTeam,
          bowlingTeam: match.bowlingTeam,
        }
      : match;

  let state = createInitialMatchState(seedMatch, { continuous });
  const replayOptions = {
    maxOvers,
    continuous,
    teamA: match.teamA,
    teamB: match.teamB,
  };

  const cyclesSet = new Set();
  const snapshots = [];

  for (const ball of balls) {
    const stateBefore = state;
    const { nextState } = applyBallToState(stateBefore, ball, replayOptions);
    state = nextState;

    const ballCycle = ball.cycle ?? 1;
    cyclesSet.add(ballCycle);

    if (since !== null && ball.seq <= since) {
      continue;
    }
    if (cycle !== null && ballCycle !== cycle) {
      continue;
    }

    snapshots.push({
      id: ball._id.toString(),
      seq: ball.seq,
      cycle: ballCycle,
      innings: ball.innings,
      over: ball.over,
      ball: ball.ball,
      batsman: ball.batsman,
      bowler: ball.bowler,
      runs: ball.runs,
      extras: ball.extras,
      extraType: ball.extraType,
      wicket: ball.wicket,
      deliveryType: ball.deliveryType,
      commentary: ball.commentary,
      commentarySource: ball.commentarySource || 'default',
      timestamp: ball.timestamp,
      state: buildSnapshotState(stateBefore, nextState, ball),
    });
  }

  const cycles = [...cyclesSet].sort((a, b) => a - b);

  return {
    matchId: match.matchId,
    activeCycle: match.cycle,
    cycles,
    latestSeq: balls.length > 0 ? balls[balls.length - 1].seq : 0,
    snapshots,
  };
};
