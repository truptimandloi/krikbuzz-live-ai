import type { Ball, Match } from '@/types/match';

/**
 * Converts cricket over notation (e.g. 4.3 = 4 overs and 3 legal balls) to decimal overs (4.5).
 */
export function oversToDecimal(overs: number): number {
  const whole = Math.floor(Math.max(0, overs));
  const balls = Math.round((Math.max(0, overs) - whole) * 10);
  return whole + balls / 6;
}

export function computeRunRate(totalRuns: number, overs: number): string | null {
  const decimalOvers = oversToDecimal(overs);
  if (decimalOvers <= 0) {
    return null;
  }
  return (totalRuns / decimalOvers).toFixed(2);
}

export function formatOversDisplay(overs: number): string {
  const whole = Math.floor(Math.max(0, overs));
  const balls = Math.round((Math.max(0, overs) - whole) * 10);
  return `${whole}.${balls}`;
}

export function getTeamDisplayName(match: Match, shortCode: string): string {
  const normalized = shortCode.toUpperCase();
  if (match.teamA.shortCode.toUpperCase() === normalized) {
    return match.teamA.name;
  }
  if (match.teamB.shortCode.toUpperCase() === normalized) {
    return match.teamB.name;
  }
  return shortCode;
}

export function getDeliveryBadge(ball: Ball): {
  label: string;
  shortLabel: string;
  tone: 'wicket' | 'six' | 'four' | 'extra' | 'runs' | 'dot';
} {
  if (ball.wicket?.isWicket) {
    return { label: 'WICKET', shortLabel: 'W', tone: 'wicket' };
  }
  if (ball.extraType === 'wide') {
    return {
      label: ball.extras > 1 ? `WIDE +${ball.extras - 1}` : 'WIDE',
      shortLabel: 'WD',
      tone: 'extra',
    };
  }
  if (ball.extraType === 'no-ball') {
    return {
      label: ball.runs > 0 ? `NO-BALL +${ball.runs}` : 'NO-BALL',
      shortLabel: 'NB',
      tone: 'extra',
    };
  }
  if (ball.extraType === 'bye') {
    return { label: `${ball.extras} BYE${ball.extras === 1 ? '' : 'S'}`, shortLabel: `B${ball.extras}`, tone: 'extra' };
  }
  if (ball.extraType === 'leg-bye') {
    return { label: `${ball.extras} LEG-BYE${ball.extras === 1 ? '' : 'S'}`, shortLabel: `LB${ball.extras}`, tone: 'extra' };
  }
  if (ball.runs === 6) {
    return { label: 'SIX', shortLabel: '6', tone: 'six' };
  }
  if (ball.runs === 4) {
    return { label: 'FOUR', shortLabel: '4', tone: 'four' };
  }
  if (ball.runs === 0) {
    return { label: 'DOT BALL', shortLabel: '•', tone: 'dot' };
  }
  return {
    label: `${ball.runs} RUN${ball.runs === 1 ? '' : 'S'}`,
    shortLabel: String(ball.runs),
    tone: 'runs',
  };
}

/**
 * Merges incoming balls into an existing list without duplicates, sorted ascending by seq.
 * Preserves newer AI commentary if a ball already exists with updated commentary.
 */
export function mergeBallsSorted(existing: Ball[], incoming: Ball[]): Ball[] {
  const bySeq = new Map<number, Ball>();

  for (const ball of existing) {
    bySeq.set(ball.seq, ball);
  }

  for (const ball of incoming) {
    const previous = bySeq.get(ball.seq);
    if (!previous) {
      bySeq.set(ball.seq, ball);
      continue;
    }

    const keepPreviousCommentary =
      previous.commentarySource === 'ai' && ball.commentarySource !== 'ai';

    bySeq.set(ball.seq, {
      ...previous,
      ...ball,
      commentary: keepPreviousCommentary ? previous.commentary : ball.commentary,
      commentarySource: keepPreviousCommentary
        ? previous.commentarySource
        : ball.commentarySource,
      commentaryStatus: keepPreviousCommentary
        ? previous.commentaryStatus
        : ball.commentaryStatus,
    });
  }

  return [...bySeq.values()].sort((a, b) => a.seq - b.seq);
}

export function formatTimeShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function isLegalExtraType(extraType: Ball['extraType']): boolean {
  return extraType !== 'wide' && extraType !== 'no-ball';
}
