import mongoose from 'mongoose';
import { Ball } from '../models/Ball.js';
import { Match, MATCH_ID_REGEX } from '../models/Match.js';
import { buildMatchRewindSnapshots } from '../services/rewindService.js';
import { AppError } from '../utils/AppError.js';

const NON_NEGATIVE_INT_REGEX = /^\d+$/;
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

const parseSinceParam = (rawSince) => {
  if (rawSince === undefined) {
    return null;
  }

  if (Array.isArray(rawSince)) {
    throw new AppError('Query parameter "since" must be provided only once.', 400);
  }

  if (typeof rawSince !== 'string' || !NON_NEGATIVE_INT_REGEX.test(rawSince.trim())) {
    throw new AppError('Query parameter "since" must be a non-negative integer.', 400);
  }

  const parsed = Number(rawSince.trim());
  if (!Number.isSafeInteger(parsed)) {
    throw new AppError('Query parameter "since" exceeds safe integer range.', 400);
  }

  return parsed;
};

const parseCycleParam = (rawCycle) => {
  if (rawCycle === undefined) {
    return null;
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

export const getMatches = async (_req, res) => {
  const matches = await Match.find().sort({ createdAt: -1 });

  res.status(200).json({
    matches,
  });
};

export const getMatchById = async (req, res) => {
  const match = await resolveMatch(req.params.id);

  res.status(200).json({
    match,
  });
};

export const getMatchBalls = async (req, res) => {
  const since = parseSinceParam(req.query.since);
  const cycle = parseCycleParam(req.query.cycle);
  const match = await resolveMatch(req.params.id);

  const filter = { matchId: match.matchId };
  if (cycle !== null) {
    filter.cycle = cycle;
  }
  if (since !== null) {
    filter.seq = { $gt: since };
  }

  const balls = await Ball.find(filter).sort({ seq: 1 });

  res.status(200).json({
    balls,
  });
};

export const getMatchRewind = async (req, res) => {
  const since = parseSinceParam(req.query.since);
  const cycle = parseCycleParam(req.query.cycle);
  const match = await resolveMatch(req.params.id);

  const rewind = await buildMatchRewindSnapshots(match, { since, cycle });

  res.status(200).json(rewind);
};
