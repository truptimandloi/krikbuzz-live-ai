'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftIcon,
  PauseIcon,
  PlayIcon,
  RadioIcon,
  RefreshIcon,
  RewindIcon,
  SkipBackIcon,
  SkipForwardIcon,
  SparklesIcon,
} from '@/components/ui/Icons';
import { ConnectionBadge } from '@/components/ui/StatusBadge';
import { EmptyState, ErrorState, ScoreboardSkeleton } from '@/components/ui/StateBanner';
import { TeamCrest } from '@/components/ui/TeamCrest';
import { getMatch, getMatchRewind } from '@/lib/api/matches';
import {
  formatOversDisplay,
  formatTimeShort,
  getDeliveryBadge,
  getTeamDisplayName,
} from '@/lib/cricket';
import { createMatchSocket } from '@/lib/socket/matchSocket';
import type { Ball, Match, RewindSnapshot } from '@/types/match';
import type { ConnectionStatus } from '@/types/socket';
import { RewindTimeline } from './RewindTimeline';

type PlaybackSpeed = 1 | 2 | 4;

const SPEED_INTERVAL_MS: Record<PlaybackSpeed, number> = {
  1: 1000,
  2: 500,
  4: 250,
};

const OUTCOME_PILL_CLASSES = {
  wicket: 'border-rose-500/45 bg-rose-500/18 text-rose-200',
  six: 'border-emerald-400/45 bg-emerald-500/18 text-emerald-200',
  four: 'border-sky-400/45 bg-sky-500/18 text-sky-200',
  extra: 'border-amber-400/40 bg-amber-500/14 text-amber-200',
  runs: 'border-[#2b3b5c] bg-[#141f35] text-slate-100',
  dot: 'border-[#1f2b44] bg-[#0b1220] text-slate-400',
} as const;

export function MatchRewindStudio({ matchId }: { matchId: string }) {
  const [match, setMatch] = useState<Match | null>(null);
  const [snapshots, setSnapshots] = useState<RewindSnapshot[]>([]);
  const [cycles, setCycles] = useState<number[]>([]);
  const [selectedCycle, setSelectedCycle] = useState<number | 'all'>('all');
  const [selectedSeq, setSelectedSeq] = useState<number | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);

  // Separate live stream state (NEVER overwrites selectedSeq while user explores history)
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('connecting');
  const [liveSeq, setLiveSeq] = useState(0);
  const [unseenLiveCount, setUnseenLiveCount] = useState(0);

  const loadedLatestSeqRef = useRef(0);
  const selectedSeqRef = useRef<number | null>(null);

  useEffect(() => {
    selectedSeqRef.current = selectedSeq;
  }, [selectedSeq]);

  const loadInitialRewind = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const [matchRes, rewindRes] = await Promise.all([
          getMatch(matchId, signal),
          getMatchRewind(matchId, { signal }),
        ]);

        if (signal?.aborted) return;

        setMatch(matchRes.match);
        setSnapshots(rewindRes.snapshots);
        setCycles(rewindRes.cycles);
        loadedLatestSeqRef.current = rewindRes.latestSeq;
        setLiveSeq(rewindRes.latestSeq);
        setUnseenLiveCount(0);

        if (rewindRes.snapshots.length > 0) {
          const initialSeq = rewindRes.snapshots[rewindRes.snapshots.length - 1].seq;
          setSelectedSeq(initialSeq);
        } else {
          setSelectedSeq(null);
        }
      } catch (err: unknown) {
        if (signal?.aborted) return;
        setLoadError(
          err instanceof Error ? err.message : 'Unable to load match rewind history.'
        );
      } finally {
        if (!signal?.aborted) setIsLoading(false);
      }
    },
    [matchId]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadInitialRewind(controller.signal);
    return () => controller.abort();
  }, [loadInitialRewind]);

  // Keep live Socket.IO running in the background WITHOUT shifting the replay cursor
  const matchLoaded = Boolean(match);
  useEffect(() => {
    if (!matchLoaded) return;

    const socket = createMatchSocket({
      matchId,
      since: loadedLatestSeqRef.current,
    });

    const handleConnect = () => setConnectionStatus('connected');
    const handleDisconnect = () => setConnectionStatus('disconnected');
    const handleError = () => setConnectionStatus('error');
    const handleReconnectAttempt = () => {
      setConnectionStatus('reconnecting');
      socket.io.opts.query = {
        matchId,
        since: String(loadedLatestSeqRef.current),
      };
    };

    const handleBall = (event: Ball) => {
      setLiveSeq((prev) => Math.max(prev, event.seq));
      if (event.seq > loadedLatestSeqRef.current) {
        setUnseenLiveCount((prev) => prev + 1);
      }
    };

    const handleCommentary = (event: {
      seq: number;
      commentary: string;
      commentarySource: RewindSnapshot['commentarySource'];
    }) => {
      setSnapshots((prev) =>
        prev.map((snap) =>
          snap.seq === event.seq
            ? {
                ...snap,
                commentary: event.commentary,
                commentarySource: event.commentarySource,
              }
            : snap
        )
      );
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleError);
    socket.io.on('reconnect_attempt', handleReconnectAttempt);
    socket.on('ball', handleBall);
    socket.on('ball:commentary', handleCommentary);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleError);
      socket.io.off('reconnect_attempt', handleReconnectAttempt);
      socket.off('ball', handleBall);
      socket.off('ball:commentary', handleCommentary);
      socket.disconnect();
    };
  }, [matchId, matchLoaded]);

  // Incremental fetch of ONLY new snapshots (never re-downloads existing history)
  const syncNewSnapshots = useCallback(
    async (jumpToLatest: boolean) => {
      setIsSyncing(true);
      try {
        const since = loadedLatestSeqRef.current;
        const delta = await getMatchRewind(matchId, { since });

        let latestSeqAfter = loadedLatestSeqRef.current;
        if (delta.snapshots.length > 0) {
          setSnapshots((prev) => {
            const bySeq = new Map<number, RewindSnapshot>();
            for (const s of prev) bySeq.set(s.seq, s);
            for (const s of delta.snapshots) bySeq.set(s.seq, s);
            return [...bySeq.values()].sort((a, b) => a.seq - b.seq);
          });
          setCycles(delta.cycles);
          latestSeqAfter = delta.latestSeq;
          loadedLatestSeqRef.current = delta.latestSeq;
          setLiveSeq((prev) => Math.max(prev, delta.latestSeq));
        }

        if (jumpToLatest) {
          setIsPlaying(false);
          setSelectedCycle('all');
          setUnseenLiveCount(0);
          if (latestSeqAfter > 0) {
            setSelectedSeq(latestSeqAfter);
          }
          const latestMatch = await getMatch(matchId);
          setMatch(latestMatch.match);
        } else if (delta.snapshots.length > 0) {
          setUnseenLiveCount(0);
        }
      } catch {
        // Keep current replay state intact if sync fails transiently
      } finally {
        setIsSyncing(false);
      }
    },
    [matchId]
  );

  const filteredSnapshots = useMemo(
    () =>
      selectedCycle === 'all'
        ? snapshots
        : snapshots.filter((snap) => snap.cycle === selectedCycle),
    [snapshots, selectedCycle]
  );

  const currentIndex = useMemo(() => {
    if (filteredSnapshots.length === 0) return -1;
    if (selectedSeq === null) return filteredSnapshots.length - 1;
    const idx = filteredSnapshots.findIndex((s) => s.seq === selectedSeq);
    return idx >= 0 ? idx : 0;
  }, [filteredSnapshots, selectedSeq]);

  const currentSnapshot =
    currentIndex >= 0 ? filteredSnapshots[currentIndex] : null;

  const isAtLatestLive =
    currentSnapshot !== null &&
    currentSnapshot.seq >= liveSeq &&
    unseenLiveCount === 0;

  // Cycle switching keeps cursor inside selected cycle
  const handleSelectCycle = useCallback(
    (cycle: number | 'all') => {
      setIsPlaying(false);
      setSelectedCycle(cycle);
      const nextList =
        cycle === 'all'
          ? snapshots
          : snapshots.filter((snap) => snap.cycle === cycle);
      if (nextList.length > 0) {
        setSelectedSeq(nextList[0].seq);
      }
    },
    [snapshots]
  );

  const handleSelectSeq = useCallback((seq: number) => {
    setIsPlaying(false);
    setSelectedSeq(seq);
  }, []);

  const stepPrev = useCallback(() => {
    setIsPlaying(false);
    if (currentIndex > 0) {
      setSelectedSeq(filteredSnapshots[currentIndex - 1].seq);
    }
  }, [currentIndex, filteredSnapshots]);

  const stepNext = useCallback(() => {
    if (currentIndex >= 0 && currentIndex < filteredSnapshots.length - 1) {
      setSelectedSeq(filteredSnapshots[currentIndex + 1].seq);
    } else {
      setIsPlaying(false);
    }
  }, [currentIndex, filteredSnapshots]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    if (filteredSnapshots.length === 0 || currentIndex >= filteredSnapshots.length - 1) {
      setIsPlaying(false);
      return;
    }

    const timer = setInterval(() => {
      setSelectedSeq((prevSeq) => {
        const idx = filteredSnapshots.findIndex((s) => s.seq === prevSeq);
        if (idx < 0 || idx >= filteredSnapshots.length - 1) {
          setIsPlaying(false);
          return prevSeq;
        }
        return filteredSnapshots[idx + 1].seq;
      });
    }, SPEED_INTERVAL_MS[speed]);

    return () => clearInterval(timer);
  }, [isPlaying, speed, filteredSnapshots, currentIndex]);

  // Accessible keyboard shortcuts (Space = play/pause, Arrows = prev/next)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (event.code === 'Space') {
        event.preventDefault();
        if (currentIndex >= filteredSnapshots.length - 1 && filteredSnapshots.length > 0) {
          setSelectedSeq(filteredSnapshots[0].seq);
          setIsPlaying(true);
        } else {
          setIsPlaying((p) => !p);
        }
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        stepPrev();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setIsPlaying(false);
        stepNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentIndex, filteredSnapshots, stepPrev, stepNext]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="h-4 w-40 animate-pulse rounded bg-slate-800/70" />
        <ScoreboardSkeleton />
        <div className="kb-card h-44 animate-pulse" />
      </div>
    );
  }

  if (loadError || !match) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <ErrorState
          title="Could not load Match Rewind Studio"
          message={loadError || 'Match not found.'}
          onRetry={() => void loadInitialRewind()}
        />
        <div className="mt-5 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-400 hover:text-emerald-300"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            Back to matches
          </Link>
        </div>
      </div>
    );
  }

  const snapState = currentSnapshot?.state;
  const badge = currentSnapshot
    ? getDeliveryBadge(currentSnapshot as unknown as Ball)
    : null;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/match/${encodeURIComponent(match.matchId)}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-emerald-300 sm:text-sm"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            Back to Live Centre
          </Link>
          <span aria-hidden="true" className="text-slate-700">
            |
          </span>
          <div className="flex items-center gap-2">
            <RewindIcon className="h-4 w-4 text-emerald-400" />
            <h1 className="text-sm font-bold text-white sm:text-base">
              Match Rewind Studio
            </h1>
          </div>
        </div>

        {/* Live Stream Indicator (kept separate from Replay cursor) */}
        <div className="flex flex-wrap items-center gap-2">
          <ConnectionBadge status={connectionStatus} />
          <span className="rounded-md border border-[#1e2c45] bg-[#0c1220] px-2.5 py-1 font-mono text-[11px] text-slate-300">
            Live seq #{liveSeq}
          </span>
          {unseenLiveCount > 0 && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => void syncNewSnapshots(false)}
              className="inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/12 px-2.5 py-1 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/20"
            >
              <RefreshIcon className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`} />
              +{unseenLiveCount} new
            </button>
          )}
        </div>
      </div>

      {snapshots.length === 0 ? (
        <EmptyState
          title="No historical deliveries yet"
          description="Once the backend records balls for this match, every delivery will be replayable here."
          icon={<RewindIcon className="h-5 w-5" />}
        />
      ) : (
        <>
          {/* Historical Scoreboard Snapshot */}
          {currentSnapshot && snapState && badge && (
            <section
              aria-label="Historical scoreboard snapshot"
              className="kb-card overflow-hidden border-[#1f3738] bg-gradient-to-br from-[#0e192d] via-[#0c1220] to-[#091a16]"
            >
              <div
                aria-hidden="true"
                className={`h-[2px] w-full ${
                  isAtLatestLive
                    ? 'bg-gradient-to-r from-emerald-500 via-emerald-300/60 to-transparent'
                    : 'bg-gradient-to-r from-amber-400 via-amber-300/50 to-transparent'
                }`}
              />

              <div className="p-5 sm:p-6">
                {/* Replay Mode / Status Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#182339] pb-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {isAtLatestLive ? (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/35 bg-emerald-500/14 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                        <RadioIcon className="h-3.5 w-3.5" />
                        Live Synced
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/45 bg-amber-500/16 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-200">
                        <RewindIcon className="h-3.5 w-3.5" />
                        Replay Mode
                      </span>
                    )}
                    <span className="rounded-md border border-[#22304c] bg-[#0a101d] px-2 py-0.5 text-[11px] font-medium text-slate-300">
                      Cycle {snapState.cycle}
                    </span>
                    <span className="rounded-md border border-[#22304c] bg-[#0a101d] px-2 py-0.5 text-[11px] font-medium text-slate-300">
                      Innings {snapState.innings}
                    </span>
                    {snapState.inningsComplete && !snapState.cycleComplete && (
                      <span className="rounded-md border border-sky-500/35 bg-sky-500/12 px-2 py-0.5 text-[11px] font-semibold text-sky-200">
                        Innings Complete
                      </span>
                    )}
                    {snapState.cycleComplete && (
                      <span className="rounded-md border border-purple-400/35 bg-purple-500/12 px-2 py-0.5 text-[11px] font-semibold text-purple-200">
                        Cycle Complete
                      </span>
                    )}
                  </div>

                  <span className="font-mono text-xs text-slate-400">
                    Snapshot seq #{currentSnapshot.seq} ({currentIndex + 1}/
                    {filteredSnapshots.length})
                  </span>
                </div>

                {/* Score & Delivery Split */}
                <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
                  {/* Reconstructed Scoreboard */}
                  <div className="space-y-3 lg:col-span-6">
                    <p className="text-xs font-medium text-slate-400">
                      Scoreboard immediately after delivery{' '}
                      <span className="font-mono text-slate-200">
                        {currentSnapshot.over}.{currentSnapshot.ball}
                      </span>
                    </p>
                    <div className="flex flex-wrap items-center gap-4">
                      <TeamCrest shortCode={snapState.battingTeam} size="lg" />
                      <div>
                        <p className="text-lg font-bold text-white">
                          {getTeamDisplayName(match, snapState.battingTeam)}{' '}
                          <span className="font-mono text-xs text-emerald-400">
                            ({snapState.battingTeam})
                          </span>
                        </p>
                        <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
                          <p className="tabular-nums text-4xl font-black leading-none text-white sm:text-5xl">
                            {snapState.totalRuns}
                            <span className="text-slate-500">/</span>
                            {snapState.wickets}
                          </p>
                          <span className="tabular-nums text-lg font-semibold text-slate-300">
                            {formatOversDisplay(snapState.overs)} ov
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                      <span>
                        Bowling:{' '}
                        <strong className="text-slate-200">
                          {getTeamDisplayName(match, snapState.bowlingTeam)}
                        </strong>
                      </span>
                      {snapState.target !== null && (
                        <span className="font-semibold text-amber-300">
                          Target: {snapState.target}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Selected Delivery Commentary Card */}
                  <div className="kb-inset p-4 lg:col-span-6">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${OUTCOME_PILL_CLASSES[badge.tone]}`}
                      >
                        {badge.label}
                      </span>
                      <span className="text-xs font-semibold text-white">
                        {currentSnapshot.bowler}
                        <span className="mx-1 font-normal text-slate-500">to</span>
                        {currentSnapshot.batsman}
                      </span>
                      <span className="ml-auto text-[11px] text-slate-500">
                        {formatTimeShort(currentSnapshot.timestamp)}
                      </span>
                    </div>

                    <p className="mt-2.5 text-sm leading-relaxed text-slate-100">
                      {currentSnapshot.commentary}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span className="rounded bg-[#0d1526] px-2 py-0.5 font-mono text-slate-300">
                        Runs: {currentSnapshot.runs}
                      </span>
                      {currentSnapshot.extras > 0 && (
                        <span className="rounded border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-amber-200">
                          Extras: +{currentSnapshot.extras} ({currentSnapshot.extraType})
                        </span>
                      )}
                      {currentSnapshot.wicket?.isWicket &&
                        currentSnapshot.wicket.playerOut && (
                          <span className="rounded border border-rose-500/30 bg-rose-500/12 px-2 py-0.5 font-semibold text-rose-200">
                            Out: {currentSnapshot.wicket.playerOut} (
                            {currentSnapshot.wicket.kind})
                          </span>
                        )}
                      {currentSnapshot.commentarySource === 'ai' && (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                          <SparklesIcon className="h-3 w-3" />
                          AI Commentary
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Replay Controls Bar */}
          <section
            aria-label="Replay playback controls"
            className="kb-card flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={stepPrev}
                disabled={currentIndex <= 0}
                aria-label="Previous ball"
                className="kb-btn-secondary min-h-[40px] px-3 py-2 text-xs font-semibold"
              >
                <SkipBackIcon className="h-4 w-4" />
                <span className="hidden sm:inline">Prev</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (
                    !isPlaying &&
                    currentIndex >= filteredSnapshots.length - 1 &&
                    filteredSnapshots.length > 0
                  ) {
                    setSelectedSeq(filteredSnapshots[0].seq);
                  }
                  setIsPlaying((prev) => !prev);
                }}
                aria-label={isPlaying ? 'Pause replay' : 'Play replay'}
                className="kb-btn-primary min-h-[40px] min-w-[96px] px-4 py-2 text-sm"
              >
                {isPlaying ? (
                  <>
                    <PauseIcon className="h-4 w-4" />
                    Pause
                  </>
                ) : (
                  <>
                    <PlayIcon className="h-4 w-4" />
                    Play
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  stepNext();
                }}
                disabled={currentIndex >= filteredSnapshots.length - 1}
                aria-label="Next ball"
                className="kb-btn-secondary min-h-[40px] px-3 py-2 text-xs font-semibold"
              >
                <span className="hidden sm:inline">Next</span>
                <SkipForwardIcon className="h-4 w-4" />
              </button>

              {/* Speed Selector */}
              <div
                role="group"
                aria-label="Playback speed"
                className="ml-1 inline-flex rounded-lg border border-[#1d2a42] bg-[#080d18] p-0.5 text-xs"
              >
                {([1, 2, 4] as PlaybackSpeed[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={speed === option}
                    onClick={() => setSpeed(option)}
                    className={`min-h-[34px] rounded-md px-2.5 font-mono font-bold transition ${
                      speed === option
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {option}x
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="hidden text-[11px] text-slate-500 md:inline">
                Shortcuts: Space · ← · →
              </span>
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => void syncNewSnapshots(true)}
                className="kb-btn-primary min-h-[40px] px-4 py-2 text-xs font-semibold sm:text-sm"
              >
                <RadioIcon className="h-4 w-4" />
                {isSyncing ? 'Syncing...' : 'Jump to Live'}
              </button>
            </div>
          </section>

          {/* Interactive Timeline */}
          <RewindTimeline
            snapshots={filteredSnapshots}
            selectedSeq={selectedSeq}
            cycles={cycles}
            selectedCycle={selectedCycle}
            onSelectCycle={handleSelectCycle}
            onSelectSeq={handleSelectSeq}
          />
        </>
      )}
    </div>
  );
}
