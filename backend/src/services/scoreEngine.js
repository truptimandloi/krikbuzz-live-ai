import { getTeamLineup } from '../data/demoLineups.js';

export const BALLS_PER_OVER = 6;
export const MAX_WICKETS = 10;
export const DEFAULT_MAX_OVERS = 20;

const ILLEGAL_EXTRA_TYPES = new Set(['wide', 'no-ball']);

export const isLegalDelivery = (extraType = 'none') => !ILLEGAL_EXTRA_TYPES.has(extraType);

export const formatOvers = (legalBalls) => {
  const safeBalls = Math.max(0, legalBalls);
  const completedOvers = Math.floor(safeBalls / BALLS_PER_OVER);
  const remainingBalls = safeBalls % BALLS_PER_OVER;
  return Number((completedOvers + remainingBalls / 10).toFixed(1));
};

export const getCompletedRunsForStrike = ({
  runs = 0,
  extras = 0,
  extraType = 'none',
}) => {
  if (extraType === 'bye' || extraType === 'leg-bye') {
    return extras;
  }

  if (extraType === 'wide') {
    // Standard wide adds 1 penalty extra; only additional completed runs swap strike
    return Math.max(0, extras - 1);
  }

  // Normal delivery or no-ball: only runs off the bat swap strike (4 and 6 are even)
  return runs;
};

const resolveTeamName = (match, shortCode) => {
  if (match.teamA?.shortCode?.toUpperCase() === shortCode) {
    return match.teamA.name;
  }
  if (match.teamB?.shortCode?.toUpperCase() === shortCode) {
    return match.teamB.name;
  }
  return shortCode;
};

const resolveInitialInningsTeams = (match) => {
  const currentBat = match.battingTeam.toUpperCase();
  const currentBowl = match.bowlingTeam.toUpperCase();

  if (match.currentInnings === 2) {
    return {
      innings1BattingTeam: currentBowl,
      innings1BowlingTeam: currentBat,
    };
  }

  return {
    innings1BattingTeam: currentBat,
    innings1BowlingTeam: currentBowl,
  };
};

const setupInningsContext = (match, battingTeam, bowlingTeam) => {
  const battingLineup = getTeamLineup(battingTeam, resolveTeamName(match, battingTeam));
  const bowlingLineup = getTeamLineup(bowlingTeam, resolveTeamName(match, bowlingTeam));

  return {
    battingTeam,
    bowlingTeam,
    batters: battingLineup.batters,
    bowlers: bowlingLineup.bowlers,
    striker: battingLineup.batters[0],
    nonStriker: battingLineup.batters[1],
    nextBatterIndex: 2,
    bowlerIndex: 0,
    currentBowler: bowlingLineup.bowlers[0],
    batsmanRuns: {},
    totalRuns: 0,
    wickets: 0,
    legalBalls: 0,
    overs: 0,
  };
};

export const createInitialMatchState = (match, options = {}) => {
  const continuous = Boolean(options.continuous);
  const { innings1BattingTeam, innings1BowlingTeam } = resolveInitialInningsTeams(match);
  const inningsContext = setupInningsContext(match, innings1BattingTeam, innings1BowlingTeam);
  const isCompletedNonContinuous = !continuous && match.status === 'completed';

  return {
    matchId: match.matchId,
    status: isCompletedNonContinuous ? 'completed' : 'live',
    cycle: 1,
    currentInnings: 1,
    innings1BattingTeam,
    innings1BowlingTeam,
    target: null,
    lastSeq: 0,
    isCycleComplete: isCompletedNonContinuous,
    isMatchComplete: isCompletedNonContinuous,
    ...inningsContext,
  };
};

const swapStrike = (state) => {
  const previousStriker = state.striker;
  state.striker = state.nonStriker;
  state.nonStriker = previousStriker;
};

const addBatsmanRuns = (state, batsmanName, runs) => {
  if (!batsmanName || runs <= 0) {
    return;
  }
  state.batsmanRuns[batsmanName] = (state.batsmanRuns[batsmanName] || 0) + runs;
};

const cloneState = (state) => ({
  ...state,
  batsmanRuns: { ...state.batsmanRuns },
});

/**
 * Transitions a completed cycle state into a fresh match cycle without resetting seq.
 */
export const startNextCycle = (state, options = {}) => {
  const nextCycle = state.cycle + 1;
  const freshInnings = setupInningsContext(
    {
      teamA: options.teamA,
      teamB: options.teamB,
    },
    state.innings1BattingTeam,
    state.innings1BowlingTeam
  );

  return {
    ...cloneState(state),
    ...freshInnings,
    cycle: nextCycle,
    currentInnings: 1,
    target: null,
    status: 'live',
    isCycleComplete: false,
    isMatchComplete: false,
  };
};

/**
 * Applies a single delivery to the current match state without mutating the input state.
 * Returns both the next authoritative state and the normalized fields to persist on Ball.
 */
export const applyBallToState = (state, delivery, options = {}) => {
  const maxOvers = options.maxOvers ?? DEFAULT_MAX_OVERS;
  const continuous = Boolean(options.continuous);
  const maxLegalBalls = maxOvers * BALLS_PER_OVER;

  if (state.isMatchComplete && !continuous) {
    throw new Error(`Cannot apply delivery: match "${state.matchId}" is already completed.`);
  }

  let next = cloneState(state);

  // If the previous cycle has finished and continuous mode is enabled, advance to the next cycle
  if (next.isCycleComplete) {
    if (!continuous) {
      throw new Error(`Cannot apply delivery: match "${state.matchId}" is already completed.`);
    }

    const expectedCycle = next.cycle + 1;
    if (delivery.cycle !== undefined && delivery.cycle !== expectedCycle) {
      throw new Error(
        `Cycle mismatch for seq ${delivery.seq ?? next.lastSeq + 1}: expected cycle ${expectedCycle}, got ${delivery.cycle}.`
      );
    }

    next = startNextCycle(next, options);
  } else if (delivery.cycle !== undefined && delivery.cycle !== next.cycle) {
    throw new Error(
      `Cycle mismatch for seq ${delivery.seq ?? next.lastSeq + 1}: expected cycle ${next.cycle}, got ${delivery.cycle}.`
    );
  }

  if (next.wickets >= MAX_WICKETS || next.legalBalls >= maxLegalBalls) {
    throw new Error(
      `Cannot apply delivery: innings ${next.currentInnings} is already complete.`
    );
  }

  const extraType = delivery.extraType ?? 'none';
  const extras = delivery.extras ?? 0;
  const runs = delivery.runs ?? 0;
  const legal = isLegalDelivery(extraType);
  const wicket = delivery.wicket ?? {
    isWicket: false,
    kind: 'none',
    playerOut: '',
    fielder: '',
  };

  // Validate delivery innings consistency when replaying stored balls
  const deliveryInnings = delivery.innings ?? next.currentInnings;
  if (deliveryInnings !== next.currentInnings) {
    throw new Error(
      `Innings mismatch for seq ${delivery.seq ?? next.lastSeq + 1}: expected innings ${next.currentInnings}, got ${deliveryInnings}.`
    );
  }

  // Compute over/ball coordinates before advancing legalBalls
  const ballOver = Math.floor(next.legalBalls / BALLS_PER_OVER);
  const ballNumber = (next.legalBalls % BALLS_PER_OVER) + 1;

  const batsman = delivery.batsman || next.striker;
  const bowler = delivery.bowler || next.currentBowler;
  const seq = delivery.seq ?? next.lastSeq + 1;
  const cycle = next.cycle;

  // Apply scoring (extras + bat runs both count toward team total; only bat runs credit striker)
  next.totalRuns += runs + extras;
  if (extraType === 'none' || extraType === 'no-ball') {
    addBatsmanRuns(next, batsman, runs);
  }

  // Advance legal ball counter & formatted overs
  let overCompleted = false;
  if (legal) {
    next.legalBalls += 1;
    next.overs = formatOvers(next.legalBalls);
    overCompleted = next.legalBalls % BALLS_PER_OVER === 0;
  }

  // Apply wicket and bring in next batter if innings continues
  const normalizedWicket = {
    isWicket: Boolean(wicket.isWicket),
    kind: wicket.isWicket ? wicket.kind || 'bowled' : 'none',
    playerOut: wicket.isWicket ? wicket.playerOut || batsman : '',
    fielder: wicket.isWicket ? wicket.fielder || '' : '',
  };

  if (normalizedWicket.isWicket) {
    next.wickets += 1;
    if (next.wickets < MAX_WICKETS && next.nextBatterIndex < next.batters.length) {
      const incomingBatter = next.batters[next.nextBatterIndex];
      next.nextBatterIndex += 1;

      if (normalizedWicket.playerOut === next.nonStriker) {
        next.nonStriker = incomingBatter;
      } else {
        next.striker = incomingBatter;
      }
    }
  }

  // Rotate strike on odd completed runs
  const completedRuns = getCompletedRunsForStrike({ runs, extras, extraType });
  if (completedRuns % 2 === 1) {
    swapStrike(next);
  }

  // End-of-over strike swap and bowler rotation
  if (overCompleted) {
    swapStrike(next);
    next.bowlerIndex = (next.bowlerIndex + 1) % next.bowlers.length;
    next.currentBowler = next.bowlers[next.bowlerIndex];
  }

  next.lastSeq = seq;

  // Check innings / cycle completion transitions
  const innings1Done =
    next.currentInnings === 1 &&
    (next.wickets >= MAX_WICKETS || next.legalBalls >= maxLegalBalls);

  const innings2Done =
    next.currentInnings === 2 &&
    ((next.target !== null && next.totalRuns >= next.target) ||
      next.wickets >= MAX_WICKETS ||
      next.legalBalls >= maxLegalBalls);

  if (innings1Done) {
    const target = next.totalRuns + 1;
    const secondInnings = setupInningsContext(
      {
        teamA: options.teamA,
        teamB: options.teamB,
      },
      next.innings1BowlingTeam,
      next.innings1BattingTeam
    );

    Object.assign(next, secondInnings, {
      currentInnings: 2,
      target,
      status: 'live',
      isCycleComplete: false,
      isMatchComplete: false,
    });
  } else if (innings2Done) {
    next.isCycleComplete = true;
    if (continuous) {
      // Keep demo match live; the next delivery rolls cleanly into cycle + 1
      next.status = 'live';
      next.isMatchComplete = false;
    } else {
      next.status = 'completed';
      next.isMatchComplete = true;
    }
  } else {
    next.status = 'live';
  }

  const ballFields = {
    ...(delivery.match ? { match: delivery.match } : {}),
    matchId: next.matchId,
    cycle,
    innings: deliveryInnings,
    over: delivery.over ?? ballOver,
    ball: delivery.ball ?? ballNumber,
    seq,
    batsman,
    bowler,
    runs,
    extras,
    extraType,
    wicket: normalizedWicket,
    deliveryType: delivery.deliveryType,
    commentary: delivery.commentary,
    timestamp: delivery.timestamp ?? new Date(),
  };

  return { nextState: next, ballFields };
};

export const replayMatchState = (match, balls = [], options = {}) => {
  const hasStoredBalls = balls.length > 0;
  const seedMatch = hasStoredBalls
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

  let state = createInitialMatchState(seedMatch, options);
  const replayOptions = {
    ...options,
    teamA: match.teamA,
    teamB: match.teamB,
  };

  const sortedBalls = [...balls].sort((a, b) => a.seq - b.seq);

  for (const ball of sortedBalls) {
    const { nextState } = applyBallToState(state, ball, replayOptions);
    state = nextState;
  }

  return state;
};

export const stateToMatchUpdate = (state) => ({
  status: state.status,
  cycle: state.cycle,
  currentInnings: state.currentInnings,
  battingTeam: state.battingTeam,
  bowlingTeam: state.bowlingTeam,
  totalRuns: state.totalRuns,
  wickets: state.wickets,
  overs: state.overs,
  target: state.target,
});
