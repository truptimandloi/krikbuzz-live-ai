import { isLegalExtraType, oversToDecimal } from './cricket';
import type { Ball, Match } from '@/types/match';

export interface WinProbabilityResult {
  battingTeam: string;
  bowlingTeam: string;
  battingPercent: number;
  bowlingPercent: number;
  basis: string;
}

export interface OverPoint {
  overLabel: string;
  overNumber: number;
  innings1Runs: number | null;
  innings2Runs: number | null;
  innings1Cumulative: number | null;
  innings2Cumulative: number | null;
  wickets: number;
  momentum: 'surge' | 'balanced' | 'bowling';
}

export interface PartnershipBreakdown {
  currentRuns: number;
  currentBalls: number;
  highestRuns: number;
  highestBalls: number;
  averageRuns: number;
  count: number;
}

export interface MatchStoryData {
  powerplay: string;
  middleOvers: string;
  deathOvers: string;
  turningPoint: string;
  playerOfMoment: string;
}

export interface PlayerDetailStats {
  name: string;
  batting: {
    runs: number;
    ballsFaced: number;
    fours: number;
    sixes: number;
    strikeRate: string;
    boundaryPercent: string;
    runningPercent: string;
    dismissed: boolean;
    dismissalText: string;
    recentForm: string[];
  } | null;
  bowling: {
    overs: string;
    legalBalls: number;
    runsConceded: number;
    wickets: number;
    economy: string;
    dots: number;
    wides: number;
    noBalls: number;
    recentForm: string[];
  } | null;
}

const MAX_OVERS_BALLS = 120; // T20 format
const PAR_T20_SCORE = 165;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function logistic(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

/**
 * Computes a transparent, deterministic live win probability purely from real
 * Match state (runs, wickets, overs, target). Never fabricates external odds.
 */
export function computeWinProbability(match: Match): WinProbabilityResult {
  const ballsBowled = Math.round(oversToDecimal(match.overs) * 6);
  const wicketsLost = clamp(match.wickets, 0, 10);
  const wicketsInHand = 10 - wicketsLost;
  const ballsRemaining = Math.max(0, MAX_OVERS_BALLS - ballsBowled);

  if (match.currentInnings === 2 && match.target !== null) {
    const runsNeeded = match.target - match.totalRuns;
    if (runsNeeded <= 0) {
      return {
        battingTeam: match.battingTeam,
        bowlingTeam: match.bowlingTeam,
        battingPercent: 100,
        bowlingPercent: 0,
        basis: 'Target reached',
      };
    }
    if (wicketsInHand === 0 || ballsRemaining === 0) {
      return {
        battingTeam: match.battingTeam,
        bowlingTeam: match.bowlingTeam,
        battingPercent: 0,
        bowlingPercent: 100,
        basis: wicketsInHand === 0 ? 'All out' : 'Overs completed',
      };
    }

    const rrr = (runsNeeded / ballsRemaining) * 6;
    const crr = ballsBowled > 0 ? (match.totalRuns / ballsBowled) * 6 : 8;
    const z = (8.5 - rrr) * 0.42 + (wicketsInHand - 5) * 0.38 + (crr - rrr) * 0.12;
    const battingPercent = Math.round(clamp(logistic(z) * 100, 3, 97));

    return {
      battingTeam: match.battingTeam,
      bowlingTeam: match.bowlingTeam,
      battingPercent,
      bowlingPercent: 100 - battingPercent,
      basis: `Chasing ${match.target} · RRR ${rrr.toFixed(2)} · ${wicketsInHand} wkts left`,
    };
  }

  // First innings: compare projected total against T20 par (165)
  const crr = ballsBowled > 0 ? (match.totalRuns / ballsBowled) * 6 : 8.2;
  const wicketFactor = Math.max(0.45, wicketsInHand / 10);
  const projected = match.totalRuns + (ballsRemaining / 6) * Math.min(12.5, Math.max(5.5, crr * (0.72 + 0.38 * wicketFactor)));
  const z = (projected - PAR_T20_SCORE) * 0.045 + (wicketsInHand - 7) * 0.14;
  const battingPercent = ballsBowled === 0 ? 50 : Math.round(clamp(logistic(z) * 100, 8, 92));

  return {
    battingTeam: match.battingTeam,
    bowlingTeam: match.bowlingTeam,
    battingPercent,
    bowlingPercent: 100 - battingPercent,
    basis:
      ballsBowled === 0
        ? 'Even contest at start of innings'
        : `Projected ~${Math.round(projected)} vs ${PAR_T20_SCORE} par · ${wicketsInHand} wkts left`,
  };
}

/**
 * Builds per-over data for Worm Graph, Manhattan Chart, and Match Momentum
 * strictly from persisted active-cycle Ball records.
 */
export function buildOverAnalytics(match: Match, allBalls: Ball[]): OverPoint[] {
  const cycleBalls = allBalls
    .filter((b) => b.cycle === match.cycle)
    .sort((a, b) => a.seq - b.seq);

  const inn1Runs = new Map<number, number>();
  const inn2Runs = new Map<number, number>();
  const activeWickets = new Map<number, number>();
  const activeRuns = new Map<number, number>();
  let maxOver = -1;

  for (const ball of cycleBalls) {
    const overIdx = ball.over;
    if (overIdx > maxOver) maxOver = overIdx;
    const total = (ball.runs || 0) + (ball.extras || 0);

    if (ball.innings === 1) {
      inn1Runs.set(overIdx, (inn1Runs.get(overIdx) || 0) + total);
    } else if (ball.innings === 2) {
      inn2Runs.set(overIdx, (inn2Runs.get(overIdx) || 0) + total);
    }

    if (ball.innings === match.currentInnings) {
      activeRuns.set(overIdx, (activeRuns.get(overIdx) || 0) + total);
      if (ball.wicket?.isWicket) {
        activeWickets.set(overIdx, (activeWickets.get(overIdx) || 0) + 1);
      }
    }
  }

  if (maxOver < 0) return [];

  const points: OverPoint[] = [];
  let cum1 = 0;
  let cum2 = 0;
  const hasInn1 = inn1Runs.size > 0;
  const hasInn2 = inn2Runs.size > 0;
  const maxInn1Over = hasInn1 ? Math.max(...inn1Runs.keys()) : -1;
  const maxInn2Over = hasInn2 ? Math.max(...inn2Runs.keys()) : -1;

  for (let o = 0; o <= maxOver; o += 1) {
    let i1: number | null = null;
    let i1Cum: number | null = null;
    if (hasInn1 && o <= maxInn1Over) {
      i1 = inn1Runs.get(o) || 0;
      cum1 += i1;
      i1Cum = cum1;
    }

    let i2: number | null = null;
    let i2Cum: number | null = null;
    if (hasInn2 && o <= maxInn2Over) {
      i2 = inn2Runs.get(o) || 0;
      cum2 += i2;
      i2Cum = cum2;
    }

    const r = activeRuns.get(o) || 0;
    const w = activeWickets.get(o) || 0;
    const momentum: OverPoint['momentum'] =
      w > 0 || r <= 5 ? 'bowling' : r >= 10 ? 'surge' : 'balanced';

    points.push({
      overLabel: `O${o + 1}`,
      overNumber: o + 1,
      innings1Runs: i1,
      innings2Runs: i2,
      innings1Cumulative: i1Cum,
      innings2Cumulative: i2Cum,
      wickets: w,
      momentum,
    });
  }

  return points;
}

export function computePartnershipBreakdown(match: Match, allBalls: Ball[]): PartnershipBreakdown {
  const inningsBalls = allBalls
    .filter((b) => b.cycle === match.cycle && b.innings === match.currentInnings)
    .sort((a, b) => a.seq - b.seq);

  const completed: Array<{ runs: number; legalBalls: number }> = [];
  let currentRuns = 0;
  let currentBalls = 0;

  for (const ball of inningsBalls) {
    currentRuns += (ball.runs || 0) + (ball.extras || 0);
    if (isLegalExtraType(ball.extraType)) {
      currentBalls += 1;
    }
    if (ball.wicket?.isWicket) {
      completed.push({ runs: currentRuns, legalBalls: currentBalls });
      currentRuns = 0;
      currentBalls = 0;
    }
  }

  const allPartnerships = [
    ...completed,
    ...(inningsBalls.length > 0 ? [{ runs: currentRuns, legalBalls: currentBalls }] : []),
  ];

  const highest = allPartnerships.reduce(
    (best, p) => (p.runs > best.runs ? p : best),
    { runs: 0, legalBalls: 0 }
  );

  const totalRuns = allPartnerships.reduce((sum, p) => sum + p.runs, 0);
  const averageRuns =
    allPartnerships.length > 0 ? Math.round(totalRuns / allPartnerships.length) : 0;

  return {
    currentRuns,
    currentBalls,
    highestRuns: highest.runs,
    highestBalls: highest.legalBalls,
    averageRuns,
    count: allPartnerships.length,
  };
}

export function buildMatchInsights(match: Match, allBalls: Ball[]): string[] {
  const inningsBalls = allBalls
    .filter((b) => b.cycle === match.cycle && b.innings === match.currentInnings)
    .sort((a, b) => a.seq - b.seq);

  if (inningsBalls.length === 0) return [];

  const totalRuns = inningsBalls.reduce((sum, b) => sum + (b.runs || 0) + (b.extras || 0), 0);
  let boundaryRuns = 0;
  let dotBalls = 0;
  let legalBalls = 0;
  let extras = 0;
  const overTotals = new Map<number, number>();

  for (const ball of inningsBalls) {
    const isBat = ball.extraType === 'none' || ball.extraType === 'no-ball';
    if (isBat && (ball.runs === 4 || ball.runs === 6)) {
      boundaryRuns += ball.runs;
    }
    if (isLegalExtraType(ball.extraType)) {
      legalBalls += 1;
      if ((ball.runs || 0) === 0 && (ball.extras || 0) === 0) {
        dotBalls += 1;
      }
    }
    extras += ball.extras || 0;
    overTotals.set(ball.over, (overTotals.get(ball.over) || 0) + (ball.runs || 0) + (ball.extras || 0));
  }

  const insights: string[] = [];

  if (totalRuns > 0) {
    const boundaryPct = Math.round((boundaryRuns / totalRuns) * 100);
    insights.push(
      `${match.battingTeam} has scored ${boundaryPct}% of total runs (${boundaryRuns}/${totalRuns}) through boundaries.`
    );
  }

  if (legalBalls > 0) {
    const dotPct = Math.round((dotBalls / legalBalls) * 100);
    insights.push(
      `Dot-ball pressure stands at ${dotPct}% (${dotBalls} dots in ${legalBalls} legal deliveries).`
    );
  }

  if (overTotals.size > 0) {
    let bestOver = -1;
    let bestRuns = -1;
    for (const [over, runs] of overTotals.entries()) {
      if (runs > bestRuns) {
        bestRuns = runs;
        bestOver = over;
      }
    }
    if (bestOver >= 0) {
      insights.push(
        `Most productive over so far: Over ${bestOver + 1} yielded ${bestRuns} runs.`
      );
    }
  }

  if (extras > 0 && totalRuns > 0) {
    const extraPct = Math.round((extras / totalRuns) * 100);
    insights.push(
      `Extras account for ${extras} run${extras === 1 ? '' : 's'} (${extraPct}% of team total).`
    );
  }

  return insights.slice(0, 4);
}

export function buildMatchStory(match: Match, allBalls: Ball[]): MatchStoryData | null {
  const inningsBalls = allBalls
    .filter((b) => b.cycle === match.cycle && b.innings === match.currentInnings)
    .sort((a, b) => a.seq - b.seq);

  if (inningsBalls.length === 0) return null;

  const summarizePhase = (startOver: number, endOver: number, label: string) => {
    const slice = inningsBalls.filter((b) => b.over >= startOver && b.over <= endOver);
    if (slice.length === 0) {
      return `${label} has not started yet in the current innings.`;
    }
    const runs = slice.reduce((sum, b) => sum + (b.runs || 0) + (b.extras || 0), 0);
    const wkts = slice.filter((b) => b.wicket?.isWicket).length;
    const fours = slice.filter((b) => b.runs === 4 && (b.extraType === 'none' || b.extraType === 'no-ball')).length;
    const sixes = slice.filter((b) => b.runs === 6 && (b.extraType === 'none' || b.extraType === 'no-ball')).length;
    return `${match.battingTeam} scored ${runs} run${runs === 1 ? '' : 's'} for ${wkts} wicket${wkts === 1 ? '' : 's'} (${fours} four${fours === 1 ? '' : 's'}, ${sixes} six${sixes === 1 ? '' : 'es'}).`;
  };

  // Turning point: latest wicket, or highest-scoring delivery
  const wickets = inningsBalls.filter((b) => b.wicket?.isWicket);
  let turningPoint = 'No wickets have fallen yet; momentum remains open.';
  if (wickets.length > 0) {
    const key = wickets[wickets.length - 1];
    turningPoint = `${key.bowler} dismissed ${key.wicket.playerOut || key.batsman} (${key.wicket.kind}) at ${key.over}.${key.ball}.`;
  } else {
    const biggest = inningsBalls.reduce((best, b) => (b.runs > best.runs ? b : best), inningsBalls[0]);
    if (biggest.runs >= 4) {
      turningPoint = `${biggest.batsman} smashed ${biggest.runs} off ${biggest.bowler} at ${biggest.over}.${biggest.ball}.`;
    }
  }

  // Player of the moment from persisted runs/wickets
  const batRuns = new Map<string, number>();
  const bowlWkts = new Map<string, number>();
  for (const ball of inningsBalls) {
    if (ball.extraType === 'none' || ball.extraType === 'no-ball') {
      batRuns.set(ball.batsman, (batRuns.get(ball.batsman) || 0) + (ball.runs || 0));
    }
    if (ball.wicket?.isWicket && ball.wicket.kind !== 'run-out') {
      bowlWkts.set(ball.bowler, (bowlWkts.get(ball.bowler) || 0) + 1);
    }
  }

  const topBatter = [...batRuns.entries()].sort((a, b) => b[1] - a[1])[0];
  const topBowler = [...bowlWkts.entries()].sort((a, b) => b[1] - a[1])[0];

  let playerOfMoment = 'Match is just getting underway.';
  if (topBatter && topBatter[1] > 0) {
    playerOfMoment = `${topBatter[0]} leads with ${topBatter[1]} runs${topBowler ? `, while ${topBowler[0]} has ${topBowler[1]} wicket${topBowler[1] === 1 ? '' : 's'}.` : '.'}`;
  } else if (topBowler) {
    playerOfMoment = `${topBowler[0]} leads the bowling with ${topBowler[1]} wicket${topBowler[1] === 1 ? '' : 's'}.`;
  }

  return {
    powerplay: summarizePhase(0, 5, 'Powerplay (Overs 1–6)'),
    middleOvers: summarizePhase(6, 14, 'Middle overs (Overs 7–15)'),
    deathOvers: summarizePhase(15, 19, 'Death overs (Overs 16–20)'),
    turningPoint,
    playerOfMoment,
  };
}

export function getPlayerDetailStats(
  match: Match,
  allBalls: Ball[],
  playerName: string
): PlayerDetailStats {
  const inningsBalls = allBalls
    .filter((b) => b.cycle === match.cycle && b.innings === match.currentInnings)
    .sort((a, b) => a.seq - b.seq);

  let batRuns = 0;
  let ballsFaced = 0;
  let fours = 0;
  let sixes = 0;
  let dismissed = false;
  let dismissalText = 'Not out';
  const batForm: string[] = [];

  let bowlLegal = 0;
  let runsConceded = 0;
  let wickets = 0;
  let dots = 0;
  let wides = 0;
  let noBalls = 0;
  const bowlForm: string[] = [];

  for (const ball of inningsBalls) {
    if (ball.batsman === playerName) {
      const isBat = ball.extraType === 'none' || ball.extraType === 'no-ball';
      const r = isBat ? ball.runs || 0 : 0;
      batRuns += r;
      if (ball.extraType !== 'wide') ballsFaced += 1;
      if (r === 4) fours += 1;
      if (r === 6) sixes += 1;

      if (ball.wicket?.isWicket && (ball.wicket.playerOut || ball.batsman) === playerName) {
        batForm.push('W');
      } else if (ball.extraType === 'wide') {
        batForm.push('WD');
      } else if (ball.extraType === 'no-ball') {
        batForm.push('NB');
      } else {
        batForm.push(String(r));
      }
    }

    if (
      ball.wicket?.isWicket &&
      (ball.wicket.playerOut || ball.batsman) === playerName
    ) {
      dismissed = true;
      dismissalText = `${ball.wicket.kind} (${ball.bowler})`;
    }

    if (ball.bowler === playerName) {
      const legal = isLegalExtraType(ball.extraType);
      if (legal) bowlLegal += 1;
      if (ball.extraType === 'wide') {
        wides += 1;
        runsConceded += ball.extras || 0;
        bowlForm.push('WD');
      } else if (ball.extraType === 'no-ball') {
        noBalls += 1;
        runsConceded += (ball.runs || 0) + (ball.extras || 0);
        bowlForm.push('NB');
      } else if (ball.extraType === 'none') {
        runsConceded += ball.runs || 0;
        if ((ball.runs || 0) === 0 && !ball.wicket?.isWicket) dots += 1;
        bowlForm.push(ball.wicket?.isWicket ? 'W' : String(ball.runs || 0));
      } else {
        bowlForm.push(ball.extraType === 'bye' ? 'B' : 'LB');
      }

      if (ball.wicket?.isWicket && ball.wicket.kind !== 'run-out') {
        wickets += 1;
      }
    }
  }

  const boundaryRuns = fours * 4 + sixes * 6;
  const runningRuns = Math.max(0, batRuns - boundaryRuns);

  return {
    name: playerName,
    batting:
      ballsFaced > 0 || dismissed
        ? {
            runs: batRuns,
            ballsFaced,
            fours,
            sixes,
            strikeRate: ballsFaced > 0 ? ((batRuns / ballsFaced) * 100).toFixed(1) : '0.0',
            boundaryPercent:
              batRuns > 0 ? `${Math.round((boundaryRuns / batRuns) * 100)}%` : '0%',
            runningPercent:
              batRuns > 0 ? `${Math.round((runningRuns / batRuns) * 100)}%` : '0%',
            dismissed,
            dismissalText,
            recentForm: batForm.slice(-6),
          }
        : null,
    bowling:
      bowlLegal > 0 || wides > 0 || noBalls > 0
        ? {
            overs: `${Math.floor(bowlLegal / 6)}.${bowlLegal % 6}`,
            legalBalls: bowlLegal,
            runsConceded,
            wickets,
            economy: bowlLegal > 0 ? ((runsConceded / bowlLegal) * 6).toFixed(2) : '0.00',
            dots,
            wides,
            noBalls,
            recentForm: bowlForm.slice(-6),
          }
        : null,
  };
}
