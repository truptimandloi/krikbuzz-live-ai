'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertIcon, CheckCircleIcon, LockIcon } from '@/components/ui/Icons';
import { GuestPrompt } from '@/components/ui/StateBanner';
import { useAuth } from '@/context/AuthContext';
import { submitPrediction } from '@/lib/api/matches';
import { getOverRunsSummary } from '@/lib/matchStats';
import type {
  Ball,
  LeaderboardEntry,
  Match,
  Prediction,
  PredictionBucket,
} from '@/types/match';
import { LeaderboardCard } from './LeaderboardCard';

const BUCKET_OPTIONS: {
  value: PredictionBucket;
  label: string;
  desc: string;
}[] = [
  { value: '0-5', label: '0–5', desc: 'Quiet over' },
  { value: '6-10', label: '6–10', desc: 'Steady over' },
  { value: '11+', label: '11+', desc: 'Big over' },
];

function getBucketFromRuns(runs: number): PredictionBucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

function getHistoryStorageKey(userId: string, matchId: string): string {
  return `krikbuzz_preds_${userId}_${matchId}`;
}

function loadSavedPredictions(userId: string, matchId: string): Prediction[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getHistoryStorageKey(userId, matchId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as Prediction[]) : [];
  } catch {
    return [];
  }
}

function savePredictions(userId: string, matchId: string, preds: Prediction[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getHistoryStorageKey(userId, matchId),
      JSON.stringify(preds.slice(0, 30))
    );
  } catch {
    // Ignore storage errors
  }
}

interface PredictionPanelProps {
  match: Match;
  balls: Ball[];
  leaderboard: LeaderboardEntry[];
  leaderboardLoading: boolean;
  leaderboardError: string | null;
  onRefreshLeaderboard: () => void;
}

export function PredictionPanel({
  match,
  balls,
  leaderboard,
  leaderboardLoading,
  leaderboardError,
  onRefreshLeaderboard,
}: PredictionPanelProps) {
  const { user, token, isAuthenticated } = useAuth();

  const nextAvailableOver = useMemo(() => {
    const startedOvers = new Set(
      balls
        .filter((b) => b.cycle === match.cycle && b.innings === match.currentInnings)
        .map((b) => b.over)
    );
    let candidate = Math.floor(match.overs);
    while (startedOvers.has(candidate) && candidate < 19) {
      candidate += 1;
    }
    return candidate;
  }, [balls, match.cycle, match.currentInnings, match.overs]);

  const currentOverProgress = useMemo(
    () =>
      getOverRunsSummary(balls, match.cycle, match.currentInnings, Math.floor(match.overs))
        .legalBalls,
    [balls, match.cycle, match.currentInnings, match.overs]
  );

  const [innings, setInnings] = useState<1 | 2>(match.currentInnings);
  const [overInput, setOverInput] = useState<string>(String(nextAvailableOver));
  const [bucket, setBucket] = useState<PredictionBucket>('6-10');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [myPredictions, setMyPredictions] = useState<Prediction[]>([]);

  useEffect(() => {
    if (user?.id) {
      setMyPredictions(loadSavedPredictions(user.id, match.matchId));
    } else {
      setMyPredictions([]);
    }
  }, [user?.id, match.matchId]);

  const parsedOver = Number.parseInt(overInput, 10);
  const isOverNumberValid = !Number.isNaN(parsedOver) && parsedOver >= 0 && parsedOver <= 19;

  const selectedOverState = useMemo(() => {
    if (!isOverNumberValid) {
      return { locked: false, reason: null as string | null };
    }
    if (innings < match.currentInnings) {
      return { locked: true, reason: `Innings ${innings} already completed.` };
    }
    if (innings === match.currentInnings) {
      const hasAnyBall = balls.some(
        (b) => b.cycle === match.cycle && b.innings === innings && b.over === parsedOver
      );
      if (Math.floor(match.overs) > parsedOver) {
        return { locked: true, reason: `Over ${parsedOver} already completed.` };
      }
      if (hasAnyBall) {
        return { locked: true, reason: `Over ${parsedOver} is locked (already started).` };
      }
    }
    return { locked: false, reason: null };
  }, [balls, innings, isOverNumberValid, match.currentInnings, match.cycle, match.overs, parsedOver]);

  const cyclePredictions = useMemo(
    () => myPredictions.filter((p) => p.cycle === match.cycle),
    [myPredictions, match.cycle]
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || !user || isSubmitting) {
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isOverNumberValid) {
      setErrorMsg('Over must be a whole number between 0 and 19.');
      return;
    }

    if (selectedOverState.locked) {
      setErrorMsg(selectedOverState.reason || 'This over is locked for predictions.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { prediction } = await submitPrediction(
        match.matchId,
        { innings, over: parsedOver, bucket },
        token
      );
      setSuccessMsg(
        `Locked in: Cycle ${prediction.cycle}, Inn ${prediction.innings}, Over ${prediction.over} → ${prediction.bucket} runs.`
      );
      setMyPredictions((prev) => {
        const next = [prediction, ...prev.filter((p) => p.id !== prediction.id)];
        savePredictions(user.id, match.matchId, next);
        return next;
      });
      if (parsedOver < 19) {
        setOverInput(String(parsedOver + 1));
      }
      onRefreshLeaderboard();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to submit prediction.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {!isAuthenticated ? (
        <GuestPrompt
          actionLabel="predict upcoming overs and climb the leaderboard"
          nextPath={`/match/${encodeURIComponent(match.matchId)}`}
        />
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-[#1a253c] bg-[#080d18]/80 p-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">Predict Over Runs</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Current over progress:{' '}
                <span className="font-mono text-slate-200">{currentOverProgress}/6</span> legal
                balls · Next open:{' '}
                <span className="font-mono text-emerald-300">Over {nextAvailableOver}</span>
              </p>
            </div>
            <span className="shrink-0 rounded-md border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
              +10 pts
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="pred-innings"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Innings
              </label>
              <select
                id="pred-innings"
                value={innings}
                onChange={(e) => setInnings(Number(e.target.value) as 1 | 2)}
                disabled={isSubmitting}
                className="kb-input min-h-[40px] px-3 py-2 text-sm"
              >
                <option value={1}>Innings 1</option>
                <option value={2}>Innings 2</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="pred-over"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Over (0–19)
              </label>
              <div className="flex gap-1.5">
                <input
                  id="pred-over"
                  type="number"
                  min={0}
                  max={19}
                  step={1}
                  value={overInput}
                  onChange={(e) => setOverInput(e.target.value)}
                  disabled={isSubmitting}
                  className="kb-input min-h-[40px] px-3 py-2 text-sm tabular-nums"
                />
                <button
                  type="button"
                  title="Jump to next upcoming over"
                  onClick={() => {
                    setInnings(match.currentInnings);
                    setOverInput(String(nextAvailableOver));
                    setErrorMsg(null);
                  }}
                  className="kb-btn-secondary min-h-[40px] shrink-0 px-2.5 text-[11px] font-semibold"
                >
                  Next
                </button>
              </div>
            </div>
          </div>

          {/* Open / Locked indicator for selected over */}
          {isOverNumberValid && (
            <div
              className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-[11px] font-medium ${
                selectedOverState.locked
                  ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                  : 'border-emerald-500/25 bg-emerald-500/8 text-emerald-300'
              }`}
            >
              {selectedOverState.locked ? (
                <>
                  <LockIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>{selectedOverState.reason}</span>
                </>
              ) : (
                <>
                  <CheckCircleIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Innings {innings}, Over {parsedOver} is open for predictions.
                  </span>
                </>
              )}
            </div>
          )}

          <fieldset>
            <legend className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Select Runs Bucket
            </legend>
            <div className="grid grid-cols-3 gap-2">
              {BUCKET_OPTIONS.map((option) => {
                const selected = bucket === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setBucket(option.value)}
                    disabled={isSubmitting}
                    className={`rounded-xl border px-2.5 py-3 text-center transition disabled:opacity-60 ${
                      selected
                        ? 'border-emerald-400 bg-emerald-500/18 text-white shadow-sm shadow-emerald-950/50'
                        : 'border-[#22304c] bg-[#0c1220] text-slate-300 hover:border-slate-500 hover:text-white'
                    }`}
                  >
                    <span className="block text-base font-extrabold tabular-nums">
                      {option.label}
                    </span>
                    <span
                      className={`mt-0.5 block text-[10px] ${
                        selected ? 'text-emerald-200' : 'text-slate-400'
                      }`}
                    >
                      {option.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {successMsg && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200"
            >
              <CheckCircleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
              <span>{successMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
            >
              <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || match.status === 'completed' || selectedOverState.locked}
            className="kb-btn-primary min-h-[42px] w-full px-4 py-2 text-sm"
          >
            {isSubmitting
              ? 'Submitting prediction...'
              : selectedOverState.locked
                ? 'Over Locked'
                : 'Lock In Prediction'}
          </button>
        </form>
      )}

      {/* My Predictions History (session/device cache of real submitted POST responses) */}
      {isAuthenticated && cyclePredictions.length > 0 && (
        <div className="rounded-xl border border-[#1a253c] bg-[#080d18]/80 p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-300">
              My Predictions (This Browser)
            </h3>
            <span className="text-[10px] text-slate-500">Cycle {match.cycle}</span>
          </div>
          <ul className="space-y-2">
            {cyclePredictions.map((pred) => {
              const summary = getOverRunsSummary(balls, pred.cycle, pred.innings, pred.over);
              const won = summary.completed && getBucketFromRuns(summary.totalRuns) === pred.bucket;
              return (
                <li
                  key={pred.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1a253c] bg-[#0c1220] px-3 py-2 text-xs"
                >
                  <span className="font-medium text-slate-200">
                    Inn {pred.innings} · Over {pred.over}{' '}
                    <span className="ml-1 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-white">
                      {pred.bucket}
                    </span>
                  </span>

                  {summary.completed ? (
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                        won
                          ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                          : 'border-slate-600 bg-slate-800/80 text-slate-300'
                      }`}
                    >
                      {won
                        ? `Hit +10 pts (${summary.totalRuns}r)`
                        : `Missed 0 pts (${summary.totalRuns}r)`}
                    </span>
                  ) : summary.legalBalls > 0 ? (
                    <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-200">
                      Locked ({summary.legalBalls}/6b)
                    </span>
                  ) : (
                    <span className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-200">
                      Pending
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <LeaderboardCard
        entries={leaderboard}
        cycle={match.cycle}
        isLoading={leaderboardLoading}
        error={leaderboardError}
        onRefresh={onRefreshLeaderboard}
      />
    </div>
  );
}
