import { getTeamLineup } from '../data/demoLineups.js';

const OUTCOME_WEIGHTS = Object.freeze([
  { key: 'dot', weight: 30 },
  { key: 'single', weight: 28 },
  { key: 'double', weight: 10 },
  { key: 'triple', weight: 2 },
  { key: 'four', weight: 11 },
  { key: 'six', weight: 5 },
  { key: 'wicket', weight: 5 },
  { key: 'wide', weight: 4 },
  { key: 'no-ball', weight: 2 },
  { key: 'bye', weight: 1.5 },
  { key: 'leg-bye', weight: 1.5 },
]);

const TOTAL_WEIGHT = OUTCOME_WEIGHTS.reduce((sum, item) => sum + item.weight, 0);

const WICKET_TYPES = Object.freeze(['bowled', 'caught', 'lbw', 'stumped', 'run-out']);

const pickRandom = (items) => items[Math.floor(Math.random() * items.length)];

const pickWeightedOutcome = () => {
  let roll = Math.random() * TOTAL_WEIGHT;
  for (const entry of OUTCOME_WEIGHTS) {
    roll -= entry.weight;
    if (roll <= 0) {
      return entry.key;
    }
  }
  return 'dot';
};

export const generateNextDelivery = (state) => {
  const striker = state.striker;
  const nonStriker = state.nonStriker;
  const bowler = state.currentBowler;
  const fieldingLineup = getTeamLineup(state.bowlingTeam);
  const fielder = pickRandom(fieldingLineup.bowlers);

  const outcome = pickWeightedOutcome();

  switch (outcome) {
    case 'dot':
      return {
        runs: 0,
        extras: 0,
        extraType: 'none',
        wicket: { isWicket: false },
        deliveryType: 'dot',
        commentary: `${bowler} hits a tight length to ${striker}; no run.`,
      };

    case 'single':
      return {
        runs: 1,
        extras: 0,
        extraType: 'none',
        wicket: { isWicket: false },
        deliveryType: 'single',
        commentary: `${striker} works ${bowler} into the gap for a quick single.`,
      };

    case 'double':
      return {
        runs: 2,
        extras: 0,
        extraType: 'none',
        wicket: { isWicket: false },
        deliveryType: 'double',
        commentary: `${striker} places ${bowler} through the outfield and comes back for two.`,
      };

    case 'triple':
      return {
        runs: 3,
        extras: 0,
        extraType: 'none',
        wicket: { isWicket: false },
        deliveryType: 'triple',
        commentary: `${striker} threads the gap deep; excellent running yields three runs.`,
      };

    case 'four':
      return {
        runs: 4,
        extras: 0,
        extraType: 'none',
        wicket: { isWicket: false },
        deliveryType: 'four',
        commentary: `FOUR! ${striker} punches ${bowler} cleanly to the boundary.`,
      };

    case 'six':
      return {
        runs: 6,
        extras: 0,
        extraType: 'none',
        wicket: { isWicket: false },
        deliveryType: 'six',
        commentary: `SIX! ${striker} launches ${bowler} high over the ropes.`,
      };

    case 'wicket': {
      const kind = pickRandom(WICKET_TYPES);
      const isRunOut = kind === 'run-out';
      const playerOut = isRunOut && Math.random() < 0.35 ? nonStriker : striker;
      const commentaryByKind = {
        bowled: `WICKET! ${bowler} rattles the stumps — ${playerOut} is bowled!`,
        caught: `WICKET! ${striker} spoons it straight to ${fielder}; ${playerOut} walks back!`,
        lbw: `WICKET! Plumb in front! ${bowler} traps ${playerOut} LBW.`,
        stumped: `WICKET! ${playerOut} steps down and misses — sharp stumping off ${bowler}!`,
        'run-out': `WICKET! Direct hit from ${fielder} — ${playerOut} is run out!`,
      };

      return {
        runs: 0,
        extras: 0,
        extraType: 'none',
        wicket: {
          isWicket: true,
          kind,
          playerOut,
          fielder: kind === 'caught' || kind === 'run-out' ? fielder : '',
        },
        deliveryType: 'wicket',
        commentary: commentaryByKind[kind],
      };
    }

    case 'wide': {
      const wideExtras = Math.random() < 0.15 ? 2 : 1;
      return {
        runs: 0,
        extras: wideExtras,
        extraType: 'wide',
        wicket: { isWicket: false },
        deliveryType: 'wide',
        commentary:
          wideExtras === 1
            ? `WIDE! ${bowler} strays outside the tramline; extra ball to come.`
            : `WIDE! ${bowler} drifts way down leg and they sneak an extra run too.`,
      };
    }

    case 'no-ball': {
      const batRuns = pickRandom([0, 1, 4]);
      return {
        runs: batRuns,
        extras: 1,
        extraType: 'no-ball',
        wicket: { isWicket: false },
        deliveryType: 'no-ball',
        commentary:
          batRuns > 0
            ? `NO-BALL! ${bowler} oversteps and ${striker} collects ${batRuns} off the bat.`
            : `NO-BALL! ${bowler} oversteps the popping crease; free hit coming up.`,
      };
    }

    case 'bye': {
      const byeRuns = pickRandom([1, 2]);
      return {
        runs: 0,
        extras: byeRuns,
        extraType: 'bye',
        wicket: { isWicket: false },
        deliveryType: 'bye',
        commentary: `${byeRuns} ${byeRuns === 1 ? 'bye' : 'byes'}! Beats both bat and keeper.`,
      };
    }

    case 'leg-bye':
      return {
        runs: 0,
        extras: 1,
        extraType: 'leg-bye',
        wicket: { isWicket: false },
        deliveryType: 'leg-bye',
        commentary: `Leg-bye! Clips ${striker}'s pad off ${bowler} and they cross for one.`,
      };

    default:
      return {
        runs: 0,
        extras: 0,
        extraType: 'none',
        wicket: { isWicket: false },
        deliveryType: 'dot',
        commentary: `${bowler} bowls a dot ball to ${striker}.`,
      };
  }
};
