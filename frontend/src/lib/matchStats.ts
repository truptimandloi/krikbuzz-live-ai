import { formatOversDisplay, isLegalExtraType, oversToDecimal } from './cricket';
import type { Ball, Match } from '@/types/match';

export interface BatterStats {
  name: string;
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  strikeRate: string;
  dismissed: boolean;
  dismissalKind: string;
  isOnLastBall: boolean;
}

export interface BowlerStats {
  name: string;
  legalBalls: number;
  overs: string;
  runsConceded: number;
  wickets: number;
  economy: string;
  wides: number;
  noBalls: number;
}

export interface FallOfWicket {
  wicketNumber: number;
  scoreAtFall: number;
  overLabel: string;
  playerOut: string;
  kind: string;
  bowler: string;
}

export interface PartnershipStats {
  runs: number;
  legalBalls: number;
}

export interface ChaseStats {
  target: number;
  runsNeeded: number;
  ballsRemaining: number;
  requiredRunRate: string | null;
}

export interface ExtrasBreakdown {
  total: number;
  wide: number;
  noBall: number;
  bye: number;
  legBye: number;
  penalty: number;
}

export interface LiveMatchStats {
  activeInningsBalls: Ball[];
  lastSixBalls: Ball[];
  currentOverLegalBalls: number;
  activeBatters: BatterStats[];
  currentBowler: BowlerStats | null;
  partnership: PartnershipStats;
  chase: ChaseStats | null;
  topBatters: BatterStats[];
  topBowlers: BowlerStats[];
  boundaries: { fours: number; sixes: number };
  extras: ExtrasBreakdown;
  fallOfWickets: FallOfWicket[];
}

const DEFAULT_INNINGS_MAX_BALLS = 120; // 20 overs

function formatStrikeRate(runs: number, ballsFaced: number): string {
  if (ballsFaced <= 0) {
    return '0.0';
  }
  return ((runs / ballsFaced) * 100).toFixed(1);
}

function formatEconomy(runsConceded: number, legalBalls: number): string {
  if (legalBalls <= 0) {
    return '0.00';
  }
  return ((runsConceded / legalBalls) * 6).toFixed(2);
}

function legalBallsToOvers(legalBalls: number): string {
  const completed = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completed}.${rem}`;
}

export function computeLiveMatchStats(match: Match, allBalls: Ball[]): LiveMatchStats {
  const inningsBalls = allBalls
    .filter((b) => b.cycle === match.cycle && b.innings === match.currentInnings)
    .sort((a, b) => a.seq - b.seq);

  const batterMap = new Map<string, BatterStats>();
  const bowlerMap = new Map<string, BowlerStats>();
  const activeCreaseOrder: string[] = [];
  const fallOfWickets: FallOfWicket[] = [];

  const extras: ExtrasBreakdown = {
    total: 0,
    wide: 0,
    noBall: 0,
    bye: 0,
    legBye: 0,
    penalty: 0,
  };

  let fours = 0;
  let sixes = 0;
  let runningScore = 0;
  let runningWickets = 0;
  let totalLegalBalls = 0;

  let partnershipRuns = 0;
  let partnershipLegalBalls = 0;

  const ensureBatter = (name: string): BatterStats => {
    let entry = batterMap.get(name);
    if (!entry) {
      entry = {
        name,
        runs: 0,
        ballsFaced: 0,
        fours: 0,
        sixes: 0,
        strikeRate: '0.0',
        dismissed: false,
        dismissalKind: '',
        isOnLastBall: false,
      };
      batterMap.set(name, entry);
    }
    return entry;
  };

  const ensureBowler = (name: string): BowlerStats => {
    let entry = bowlerMap.get(name);
    if (!entry) {
      entry = {
        name,
        legalBalls: 0,
        overs: '0.0',
        runsConceded: 0,
        wickets: 0,
        economy: '0.00',
        wides: 0,
        noBalls: 0,
      };
      bowlerMap.set(name, entry);
    }
    return entry;
  };

  for (const ball of inningsBalls) {
    const legal = isLegalExtraType(ball.extraType);
    const isBatScoringDelivery = ball.extraType === 'none' || ball.extraType === 'no-ball';
    const batRuns = isBatScoringDelivery ? ball.runs || 0 : 0;
    const deliveryTotal = (ball.runs || 0) + (ball.extras || 0);

    runningScore += deliveryTotal;
    partnershipRuns += deliveryTotal;

    if (legal) {
      totalLegalBalls += 1;
      partnershipLegalBalls += 1;
    }

    if (batRuns === 4) fours += 1;
    if (batRuns === 6) sixes += 1;

    if ((ball.extras || 0) > 0) {
      extras.total += ball.extras;
      if (ball.extraType === 'wide') extras.wide += ball.extras;
      else if (ball.extraType === 'no-ball') extras.noBall += ball.extras;
      else if (ball.extraType === 'bye') extras.bye += ball.extras;
      else if (ball.extraType === 'leg-bye') extras.legBye += ball.extras;
      else if (ball.extraType === 'penalty') extras.penalty += ball.extras;
    }

    // Batter update (wides don't count as balls faced; byes/leg-byes don't count as batter runs)
    const batter = ensureBatter(ball.batsman);
    batter.runs += batRuns;
    if (ball.extraType !== 'wide') {
      batter.ballsFaced += 1;
    }
    if (batRuns === 4) batter.fours += 1;
    if (batRuns === 6) batter.sixes += 1;
    batter.strikeRate = formatStrikeRate(batter.runs, batter.ballsFaced);

    const creaseIdx = activeCreaseOrder.indexOf(ball.batsman);
    if (creaseIdx >= 0) {
      activeCreaseOrder.splice(creaseIdx, 1);
    }
    activeCreaseOrder.push(ball.batsman);

    // Bowler update (byes/leg-byes/penalties not charged to bowler; run-outs not credited as bowler wickets)
    const bowler = ensureBowler(ball.bowler);
    if (legal) {
      bowler.legalBalls += 1;
      bowler.overs = legalBallsToOvers(bowler.legalBalls);
    }
    if (ball.extraType === 'wide') {
      bowler.wides += 1;
      bowler.runsConceded += ball.extras || 0;
    } else if (ball.extraType === 'no-ball') {
      bowler.noBalls += 1;
      bowler.runsConceded += (ball.runs || 0) + (ball.extras || 0);
    } else if (ball.extraType === 'none') {
      bowler.runsConceded += ball.runs || 0;
    }
    bowler.economy = formatEconomy(bowler.runsConceded, bowler.legalBalls);

    // Wicket handling
    if (ball.wicket?.isWicket) {
      runningWickets += 1;
      const outName = ball.wicket.playerOut || ball.batsman;
      const kind = ball.wicket.kind || 'out';
      const outBatter = ensureBatter(outName);
      outBatter.dismissed = true;
      outBatter.dismissalKind = kind;

      const outIdx = activeCreaseOrder.indexOf(outName);
      if (outIdx >= 0) {
        activeCreaseOrder.splice(outIdx, 1);
      }

      if (kind !== 'run-out') {
        bowler.wickets += 1;
      }

      fallOfWickets.push({
        wicketNumber: runningWickets,
        scoreAtFall: runningScore,
        overLabel: `${ball.over}.${ball.ball}`,
        playerOut: outName,
        kind,
        bowler: ball.bowler,
      });

      // Reset current partnership after wicket falls
      partnershipRuns = 0;
      partnershipLegalBalls = 0;
    }
  }

  const lastBall = inningsBalls.length > 0 ? inningsBalls[inningsBalls.length - 1] : null;
  const activeBatters: BatterStats[] = activeCreaseOrder
    .slice(-2)
    .reverse()
    .map((name) => {
      const b = batterMap.get(name)!;
      return {
        ...b,
        isOnLastBall: Boolean(lastBall && lastBall.batsman === name && !b.dismissed),
      };
    });

  const currentBowler = lastBall ? bowlerMap.get(lastBall.bowler) || null : null;

  const topBatters = [...batterMap.values()]
    .sort((a, b) => b.runs - a.runs || a.ballsFaced - b.ballsFaced)
    .slice(0, 3);

  const topBowlers = [...bowlerMap.values()]
    .sort(
      (a, b) =>
        b.wickets - a.wickets ||
        a.runsConceded - b.runsConceded ||
        b.legalBalls - a.legalBalls
    )
    .slice(0, 3);

  // Chase / Required Run Rate (innings 2 when target is set)
  let chase: ChaseStats | null = null;
  if (match.currentInnings === 2 && match.target !== null) {
    const runsNeeded = Math.max(0, match.target - match.totalRuns);
    const ballsBowled = Math.round(oversToDecimal(match.overs) * 6);
    const ballsRemaining = Math.max(0, DEFAULT_INNINGS_MAX_BALLS - ballsBowled);
    const requiredRunRate =
      runsNeeded === 0
        ? '0.00'
        : ballsRemaining > 0
          ? ((runsNeeded / ballsRemaining) * 6).toFixed(2)
          : null;

    chase = {
      target: match.target,
      runsNeeded,
      ballsRemaining,
      requiredRunRate,
    };
  }

  const currentOverLegalBalls = totalLegalBalls % 6;

  return {
    activeInningsBalls: inningsBalls,
    lastSixBalls: inningsBalls.slice(-6),
    currentOverLegalBalls,
    activeBatters,
    currentBowler,
    partnership: {
      runs: partnershipRuns,
      legalBalls: partnershipLegalBalls,
    },
    chase,
    topBatters,
    topBowlers,
    boundaries: { fours, sixes },
    extras,
    fallOfWickets,
  };
}

export function getOverRunsSummary(
  balls: Ball[],
  cycle: number,
  innings: 1 | 2,
  over: number
): { completed: boolean; legalBalls: number; totalRuns: number } {
  const overBalls = balls.filter(
    (b) => b.cycle === cycle && b.innings === innings && b.over === over
  );

  let legalBalls = 0;
  let totalRuns = 0;
  for (const ball of overBalls) {
    totalRuns += (ball.runs || 0) + (ball.extras || 0);
    if (isLegalExtraType(ball.extraType)) {
      legalBalls += 1;
    }
  }

  return {
    completed: legalBalls >= 6,
    legalBalls,
    totalRuns,
  };
}

export function formatMatchOvers(overs: number): string {
  return formatOversDisplay(overs);
}
