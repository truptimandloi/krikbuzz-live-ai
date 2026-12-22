import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { onBallPersisted } from './ballEvents.js';
import { emitBallCommentary } from './commentaryEvents.js';
import { callGeminiGenerateContent } from './geminiClient.js';

const MAX_COMMENTARY_LENGTH = 280;

let unsubscribeBallListener = null;
let customGenerator = null;

// Tracks in-flight jobs keyed by `${matchId}:${seq}` to prevent duplicate concurrent work
const inFlightJobs = new Set();

export const setCommentaryGenerator = (fn) => {
  customGenerator = fn;
};

export const buildFallbackCommentary = (ball, match = null) => {
  const overLabel = `${ball.over}.${ball.ball}`;
  const scoreLabel = match
    ? ` (${match.battingTeam} ${match.totalRuns}/${match.wickets}, ${match.overs} ov)`
    : '';

  if (ball.wicket?.isWicket) {
    const outName = ball.wicket.playerOut || ball.batsman;
    const kind = ball.wicket.kind && ball.wicket.kind !== 'none' ? ball.wicket.kind : 'out';
    const fielderText = ball.wicket.fielder ? ` (fielder: ${ball.wicket.fielder})` : '';
    return `[${overLabel}] WICKET! ${ball.bowler} dismisses ${outName} (${kind})${fielderText}${scoreLabel}.`;
  }

  if (ball.extraType === 'wide') {
    const extraText = ball.extras === 1 ? '1 wide' : `${ball.extras} wides`;
    return `[${overLabel}] Wide from ${ball.bowler} to ${ball.batsman}; ${extraText} added${scoreLabel}.`;
  }

  if (ball.extraType === 'no-ball') {
    const batText =
      ball.runs > 0
        ? `${ball.batsman} scores ${ball.runs} off the bat plus ${ball.extras} no-ball extra`
        : `${ball.extras} no-ball extra`;
    return `[${overLabel}] No-ball by ${ball.bowler}; ${batText}${scoreLabel}.`;
  }

  if (ball.extraType === 'bye' || ball.extraType === 'leg-bye') {
    const label = ball.extraType === 'leg-bye' ? 'leg-bye' : 'bye';
    return `[${overLabel}] ${ball.extras} ${label}${ball.extras === 1 ? '' : 's'} off ${ball.bowler}${scoreLabel}.`;
  }

  if (ball.runs === 6) {
    return `[${overLabel}] SIX! ${ball.batsman} sends ${ball.bowler} over the ropes${scoreLabel}.`;
  }

  if (ball.runs === 4) {
    return `[${overLabel}] FOUR! ${ball.batsman} hits ${ball.bowler} to the boundary${scoreLabel}.`;
  }

  if (ball.runs === 0) {
    return `[${overLabel}] Dot ball from ${ball.bowler} to ${ball.batsman}${scoreLabel}.`;
  }

  const runWord = ball.runs === 1 ? 'run' : 'runs';
  return `[${overLabel}] ${ball.batsman} takes ${ball.runs} ${runWord} off ${ball.bowler}${scoreLabel}.`;
};

const buildCommentaryPrompt = (ball, match) => {
  const facts = {
    match: match
      ? {
          teams: `${match.teamA?.name || ''} (${match.teamA?.shortCode || ''}) vs ${match.teamB?.name || ''} (${match.teamB?.shortCode || ''})`,
          battingTeam: match.battingTeam,
          bowlingTeam: match.bowlingTeam,
          innings: match.currentInnings,
          score: `${match.totalRuns}/${match.wickets}`,
          overs: match.overs,
          target: match.target,
        }
      : null,
    delivery: {
      innings: ball.innings,
      over: ball.over,
      ball: ball.ball,
      seq: ball.seq,
      batsman: ball.batsman,
      bowler: ball.bowler,
      runs: ball.runs,
      extras: ball.extras,
      extraType: ball.extraType,
      isWicket: Boolean(ball.wicket?.isWicket),
      wicketKind: ball.wicket?.kind || 'none',
      playerOut: ball.wicket?.playerOut || '',
      fielder: ball.wicket?.fielder || '',
    },
  };

  return [
    'You are a concise cricket commentator.',
    'Write ONE short, natural cricket commentary sentence (max 25 words) for this delivery.',
    'Use ONLY the JSON facts provided. Never invent runs, wickets, milestones, injuries, weather, or extra events.',
    'Return plain text only with no quotes, markdown, or JSON.',
    `FACTS: ${JSON.stringify(facts)}`,
  ].join('\n');
};

export const validateGeneratedCommentary = (rawText, ball) => {
  if (typeof rawText !== 'string') {
    return null;
  }

  const cleaned = rawText
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length < 8 || cleaned.length > MAX_COMMENTARY_LENGTH) {
    return null;
  }

  // Reject JSON/code-like artifacts
  if (/^[{[]/.test(cleaned) || cleaned.includes('```')) {
    return null;
  }

  // Reject obvious factual contradictions against persisted ball data
  const lower = cleaned.toLowerCase();
  if (!ball.wicket?.isWicket && /\b(wicket|bowled him|caught out|lbw|run out|stumped)\b/.test(lower)) {
    return null;
  }

  if (ball.runs !== 6 && /\bsix!\b|\bmaximum!\b|\bover the ropes\b/.test(lower)) {
    return null;
  }

  if (ball.runs !== 4 && /\bfour!\b/.test(lower)) {
    return null;
  }

  return cleaned;
};

const requestAiCommentary = async (ball, match) => {
  const prompt = buildCommentaryPrompt(ball, match);

  if (typeof customGenerator === 'function') {
    return customGenerator({ prompt, ball, match });
  }

  if (!env.geminiApiKey) {
    return null;
  }

  return callGeminiGenerateContent({
    prompt,
    model: env.geminiCommentaryModel,
    temperature: 0.35,
    maxOutputTokens: 80,
  });
};

export const formatCommentaryEvent = (ballDoc) => ({
  type: 'ball:commentary',
  matchId: ballDoc.matchId,
  ballId: ballDoc._id.toString(),
  seq: ballDoc.seq,
  cycle: ballDoc.cycle,
  innings: ballDoc.innings,
  over: ballDoc.over,
  ball: ballDoc.ball,
  commentary: ballDoc.commentary,
  commentarySource: ballDoc.commentarySource,
  updatedAt: ballDoc.updatedAt,
});

/**
 * Generates and persists commentary for a single ball asynchronously.
 * Safe against duplicates, timeouts, invalid AI responses, and missing DB connections.
 */
export const generateAndSaveCommentary = async (ballInput) => {
  if (!ballInput || !ballInput.matchId || !Number.isInteger(ballInput.seq)) {
    return null;
  }

  if (mongoose.connection.readyState !== 1) {
    return null;
  }

  if (
    ballInput.commentaryStatus === 'generated' ||
    ballInput.commentaryStatus === 'fallback'
  ) {
    return null;
  }

  const jobKey = `${ballInput.matchId}:${ballInput.seq}`;
  if (inFlightJobs.has(jobKey)) {
    return null;
  }

  inFlightJobs.add(jobKey);

  try {
    const existing = await Ball.findOne({
      matchId: ballInput.matchId,
      seq: ballInput.seq,
    }).lean();

    if (!existing || existing.commentaryStatus !== 'pending') {
      return null;
    }

    const match = await Match.findOne({ matchId: existing.matchId })
      .select('matchId teamA teamB battingTeam bowlingTeam currentInnings totalRuns wickets overs target')
      .lean();

    let commentary = null;
    let source = 'fallback';
    let status = 'fallback';

    try {
      const aiText = await requestAiCommentary(existing, match);
      const validated = validateGeneratedCommentary(aiText, existing);
      if (validated) {
        commentary = validated;
        source = 'ai';
        status = 'generated';
      }
    } catch {
      // Safe fallback below
    }

    if (!commentary) {
      commentary = buildFallbackCommentary(existing, match).slice(0, 500);
      source = 'fallback';
      status = 'fallback';
    }

    // Atomic update ensures only one job can ever write commentary for this ball
    const updatedBall = await Ball.findOneAndUpdate(
      {
        matchId: existing.matchId,
        seq: existing.seq,
        commentaryStatus: 'pending',
      },
      {
        $set: {
          commentary,
          commentarySource: source,
          commentaryStatus: status,
        },
      },
      { returnDocument: 'after', runValidators: true }
    );

    if (!updatedBall) {
      return null;
    }

    const eventPayload = formatCommentaryEvent(updatedBall);
    emitBallCommentary(eventPayload);
    return eventPayload;
  } catch (error) {
    console.error(
      `[commentary] Failed to process ball ${jobKey}:`,
      error.message
    );
    return null;
  } finally {
    inFlightJobs.delete(jobKey);
  }
};

const handleBallPersisted = (ball) => {
  // Always decouple AI commentary from the ball persistence / WS broadcast call stack
  setImmediate(() => {
    void generateAndSaveCommentary(ball);
  });
};

export const initializeAiCommentary = () => {
  if (unsubscribeBallListener) {
    return;
  }

  unsubscribeBallListener = onBallPersisted(handleBallPersisted);
};

export const stopAiCommentary = () => {
  if (unsubscribeBallListener) {
    unsubscribeBallListener();
    unsubscribeBallListener = null;
  }
};

export const getInFlightCommentaryCount = () => inFlightJobs.size;
