'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MatchAnalyticsCharts } from '@/components/analytics/MatchAnalyticsCharts';
import { MatchStoryCard } from '@/components/analytics/MatchStoryCard';
import { PlayerModal } from '@/components/analytics/PlayerModal';
import { WinProbabilityCard } from '@/components/analytics/WinProbabilityCard';
import { AskMatchPanel } from '@/components/ask-match/AskMatchPanel';
import { BallFeed } from '@/components/ball-feed/BallFeed';
import { ChatPanel } from '@/components/chat/ChatPanel';
import { InningsSummary } from '@/components/match/InningsSummary';
import { PredictionPanel } from '@/components/predictions/PredictionPanel';
import { LiveScoreboard } from '@/components/scoreboard/LiveScoreboard';
import {
  ArrowLeftIcon,
  ChatIcon,
  RewindIcon,
  SparklesIcon,
  TrophyIcon,
} from '@/components/ui/Icons';
import { KeyboardShortcutsModal } from '@/components/ui/KeyboardShortcutsModal';
import { LiveToastStack, type LiveToastItem } from '@/components/ui/LiveToastStack';
import { ErrorState, ScoreboardSkeleton } from '@/components/ui/StateBanner';
import { useAuth } from '@/context/AuthContext';
import { useWicketNotifications } from '@/hooks/useWicketNotifications';
import {
  buildMatchInsights,
  buildMatchStory,
  buildOverAnalytics,
  computePartnershipBreakdown,
  computeWinProbability,
  getPlayerDetailStats,
} from '@/lib/analytics';
import { fetchHealth } from '@/lib/api/client';
import {
  getChatHistory,
  getLeaderboard,
  getMatch,
  getMatchBalls,
  sendChatMessage as sendChatMessageApi,
} from '@/lib/api/matches';
import { isLegalExtraType, mergeBallsSorted } from '@/lib/cricket';
import { computeLiveMatchStats } from '@/lib/matchStats';
import { createMatchSocket, type MatchSocket } from '@/lib/socket/matchSocket';
import type { Ball, ChatMessage, LeaderboardEntry, Match } from '@/types/match';
import type { ChatSendAck, ConnectionStatus } from '@/types/socket';

type SideTab = 'chat' | 'predict' | 'ask';

export function MatchCentre({ matchId }: { matchId: string }) {
  const router = useRouter();
  const { token, isLoading: authLoading } = useAuth();
  const wicketNotif = useWicketNotifications();

  const [match, setMatch] = useState<Match | null>(null);
  const [balls, setBalls] = useState<Ball[]>([]);
  const [lastSeq, setLastSeq] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('connecting');
  const [replayedCount, setReplayedCount] = useState(0);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(true);
  const [chatHistoryError, setChatHistoryError] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<SideTab>('chat');
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [toasts, setToasts] = useState<LiveToastItem[]>([]);

  const lastSeqRef = useRef(0);
  const socketRef = useRef<MatchSocket | null>(null);
  const isRecoveringRef = useRef(false);
  const replayedCountRef = useRef(0);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const caughtUpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const matchRef = useRef<Match | null>(null);
  const ballFeedRef = useRef<HTMLDivElement | null>(null);
  const askInputRef = useRef<HTMLInputElement | null>(null);
  const notifyWicketRef = useRef(wicketNotif.notifyWicket);

  useEffect(() => {
    matchRef.current = match;
  }, [match]);

  useEffect(() => {
    notifyWicketRef.current = wicketNotif.notifyWicket;
  }, [wicketNotif.notifyWicket]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<LiveToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 3));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const clearStatusTimers = useCallback(() => {
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    if (caughtUpTimerRef.current) {
      clearTimeout(caughtUpTimerRef.current);
      caughtUpTimerRef.current = null;
    }
  }, []);

  const refreshMatch = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const data = await getMatch(matchId, signal);
        setMatch(data.match);
      } catch {
        // Keep last known authoritative scoreboard during transient refreshes
      }
    },
    [matchId]
  );

  const refreshLeaderboard = useCallback(
    async (cycleOverride?: number) => {
      setLeaderboardLoading(true);
      setLeaderboardError(null);
      try {
        const data = await getLeaderboard(matchId, { cycle: cycleOverride });
        setLeaderboard(data.leaderboard);
      } catch (err: unknown) {
        setLeaderboardError(
          err instanceof Error ? err.message : 'Unable to load leaderboard.'
        );
      } finally {
        setLeaderboardLoading(false);
      }
    },
    [matchId]
  );

  // Measure real backend HTTP round-trip latency every 15 seconds
  useEffect(() => {
    let active = true;
    const measure = async () => {
      const start = performance.now();
      try {
        await fetchHealth();
        if (active) {
          setLatencyMs(Math.max(1, Math.round(performance.now() - start)));
        }
      } catch {
        if (active) {
          setLatencyMs(null);
        }
      }
    };

    void measure();
    const interval = setInterval(() => void measure(), 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  // Keyboard shortcuts (ignored when typing in inputs/textareas/selects)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === '?') {
        event.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (event.key === '/') {
        event.preventDefault();
        setActiveTab('ask');
        setTimeout(() => askInputRef.current?.focus(), 60);
      } else if (event.key.toLowerCase() === 'c') {
        setActiveTab('chat');
      } else if (event.key.toLowerCase() === 'p') {
        setActiveTab('predict');
      } else if (event.key.toLowerCase() === 'r') {
        router.push(`/match/${encodeURIComponent(matchId)}/rewind`);
      } else if (event.code === 'Space') {
        event.preventDefault();
        ballFeedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [matchId, router]);

  const loadInitialData = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      setChatLoading(true);
      setChatHistoryError(null);

      try {
        const [matchRes, ballsRes] = await Promise.all([
          getMatch(matchId, signal),
          getMatchBalls(matchId, { since: 0, signal }),
        ]);

        if (signal?.aborted) {
          return;
        }

        const merged = mergeBallsSorted([], ballsRes.balls);
        const latestSeq = merged.length > 0 ? merged[merged.length - 1].seq : 0;

        setMatch(matchRes.match);
        setBalls(merged);
        lastSeqRef.current = latestSeq;
        setLastSeq(latestSeq);
        setIsLoading(false);

        void refreshLeaderboard(matchRes.match.cycle);

        try {
          const chatRes = await getChatHistory(matchId, { limit: 50, signal });
          if (!signal?.aborted) {
            setChatMessages(chatRes.messages);
          }
        } catch (err: unknown) {
          if (!signal?.aborted) {
            setChatHistoryError(
              err instanceof Error ? err.message : 'Unable to load chat history.'
            );
          }
        } finally {
          if (!signal?.aborted) {
            setChatLoading(false);
          }
        }
      } catch (err: unknown) {
        if (signal?.aborted) {
          return;
        }
        setLoadError(
          err instanceof Error ? err.message : 'Unable to load match details.'
        );
        setIsLoading(false);
        setChatLoading(false);
      }
    },
    [matchId, refreshLeaderboard]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadInitialData(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadInitialData]);

  // Connect Socket.IO once initial match data is loaded (and reconnect if auth token changes)
  const matchLoaded = Boolean(match);
  useEffect(() => {
    if (!matchLoaded || authLoading) {
      return;
    }

    setConnectionStatus('connecting');

    const socket = createMatchSocket({
      matchId,
      since: lastSeqRef.current,
      token,
    });
    socketRef.current = socket;

    const finishSyncToLive = () => {
      setReplayedCount(replayedCountRef.current);
      setConnectionStatus('caught_up');
      isRecoveringRef.current = false;

      if (caughtUpTimerRef.current) clearTimeout(caughtUpTimerRef.current);
      caughtUpTimerRef.current = setTimeout(() => {
        setConnectionStatus('connected');
      }, 3500);
    };

    const handleConnect = () => {
      clearStatusTimers();
      if (isRecoveringRef.current) {
        replayedCountRef.current = 0;
        setReplayedCount(0);
        setConnectionStatus('syncing');
        syncTimerRef.current = setTimeout(finishSyncToLive, 900);
      } else {
        setConnectionStatus('connected');
      }
    };

    const handleDisconnect = () => {
      clearStatusTimers();
      isRecoveringRef.current = true;
      setConnectionStatus('disconnected');
    };

    const handleConnectError = () => {
      clearStatusTimers();
      isRecoveringRef.current = true;
      setConnectionStatus('error');
    };

    const handleReconnectAttempt = () => {
      clearStatusTimers();
      isRecoveringRef.current = true;
      setConnectionStatus('reconnecting');
      socket.io.opts.query = {
        matchId,
        since: String(lastSeqRef.current),
      };
    };

    const handleBall = (event: Ball) => {
      const wasNew = event.seq > lastSeqRef.current;
      setBalls((prev) => mergeBallsSorted(prev, [event]));

      if (wasNew) {
        lastSeqRef.current = event.seq;
        setLastSeq(event.seq);

        if (isRecoveringRef.current) {
          replayedCountRef.current += 1;
          setReplayedCount(replayedCountRef.current);
          if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
          syncTimerRef.current = setTimeout(finishSyncToLive, 500);
        } else {
          // Trigger live toast & optional desktop notification only for fresh live events
          if (event.wicket?.isWicket) {
            const outName = event.wicket.playerOut || event.batsman;
            const subtitle = `${outName} (${event.wicket.kind}) · ${event.bowler}`;
            pushToast({
              tone: 'wicket',
              title: 'WICKET!!',
              subtitle,
            });
            const m = matchRef.current;
            notifyWicketRef.current(
              `WICKET! ${m ? `${m.battingTeam} ${m.totalRuns}/${m.wickets + 1}` : matchId}`,
              subtitle
            );
          } else if (
            event.runs === 6 &&
            (event.extraType === 'none' || event.extraType === 'no-ball')
          ) {
            pushToast({
              tone: 'six',
              title: 'SIX!',
              subtitle: `${event.batsman} launches ${event.bowler} over the ropes!`,
            });
          } else if (
            event.runs === 4 &&
            (event.extraType === 'none' || event.extraType === 'no-ball')
          ) {
            pushToast({
              tone: 'four',
              title: 'FOUR!',
              subtitle: `${event.batsman} finds the boundary off ${event.bowler}.`,
            });
          }
        }
      }

      void refreshMatch();

      if (isLegalExtraType(event.extraType) && event.ball === 6) {
        void refreshLeaderboard(event.cycle);
      }
    };

    const handleBallCommentary = (event: {
      seq: number;
      commentary: string;
      commentarySource: Ball['commentarySource'];
    }) => {
      setBalls((prev) =>
        prev.map((existing) =>
          existing.seq === event.seq
            ? {
                ...existing,
                commentary: event.commentary,
                commentarySource: event.commentarySource,
                commentaryStatus:
                  event.commentarySource === 'ai' ? 'generated' : 'fallback',
              }
            : existing
        )
      );
    };

    const handleChatMessage = (message: ChatMessage) => {
      setChatMessages((prev) => {
        if (prev.some((existing) => existing.id === message.id)) {
          return prev;
        }
        return [...prev, message];
      });
    };

    const handleChatError = (err: { error?: string }) => {
      setChatError(err.error || 'Chat error occurred.');
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.io.on('reconnect_attempt', handleReconnectAttempt);
    socket.on('ball', handleBall);
    socket.on('ball:commentary', handleBallCommentary);
    socket.on('chat:message', handleChatMessage);
    socket.on('chat:error', handleChatError);

    return () => {
      clearStatusTimers();
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.io.off('reconnect_attempt', handleReconnectAttempt);
      socket.off('ball', handleBall);
      socket.off('ball:commentary', handleBallCommentary);
      socket.off('chat:message', handleChatMessage);
      socket.off('chat:error', handleChatError);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [
    matchId,
    matchLoaded,
    token,
    authLoading,
    refreshMatch,
    refreshLeaderboard,
    clearStatusTimers,
    pushToast,
  ]);

  const handleSendChat = useCallback(
    async (message: string, clientMessageId: string): Promise<ChatSendAck> => {
      const socket = socketRef.current;
      if (socket && socket.connected) {
        return new Promise<ChatSendAck>((resolve) => {
          const timeout = setTimeout(() => {
            resolve({ ok: false, error: 'Chat send timed out. Please try again.' });
          }, 5000);

          socket.emit('chat:send', { message, clientMessageId }, (ack) => {
            clearTimeout(timeout);
            resolve(ack);
          });
        });
      }

      if (!token) {
        return {
          ok: false,
          error: 'Authentication required to send chat messages.',
          statusCode: 401,
        };
      }

      try {
        const res = await sendChatMessageApi(matchId, { message, clientMessageId }, token);
        setChatMessages((prev) =>
          prev.some((existing) => existing.id === res.message.id)
            ? prev
            : [...prev, res.message]
        );
        return { ok: true, message: res.message };
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'status' in err
            ? (err as { status: number }).status
            : undefined;
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to send message.',
          statusCode,
        };
      }
    },
    [matchId, token]
  );

  const liveStats = useMemo(
    () => (match ? computeLiveMatchStats(match, balls) : null),
    [match, balls]
  );
  const winProb = useMemo(() => (match ? computeWinProbability(match) : null), [match]);
  const overPoints = useMemo(
    () => (match ? buildOverAnalytics(match, balls) : []),
    [match, balls]
  );
  const partnershipBreakdown = useMemo(
    () =>
      match
        ? computePartnershipBreakdown(match, balls)
        : { currentRuns: 0, currentBalls: 0, highestRuns: 0, highestBalls: 0, averageRuns: 0, count: 0 },
    [match, balls]
  );
  const matchInsights = useMemo(
    () => (match ? buildMatchInsights(match, balls) : []),
    [match, balls]
  );
  const matchStory = useMemo(
    () => (match ? buildMatchStory(match, balls) : null),
    [match, balls]
  );
  const playerModalStats = useMemo(
    () =>
      match && selectedPlayer
        ? getPlayerDetailStats(match, balls, selectedPlayer)
        : null,
    [match, balls, selectedPlayer]
  );

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="h-4 w-32 animate-pulse rounded bg-slate-800/70" />
        <ScoreboardSkeleton />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="kb-card h-[420px] animate-pulse lg:col-span-7" />
          <div className="kb-card h-[420px] animate-pulse lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (loadError || !match || !liveStats || !winProb) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <ErrorState
          title="Could not load match"
          message={loadError || 'Match not found.'}
          onRetry={() => void loadInitialData()}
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

  const tabs: { id: SideTab; label: string; icon: React.ReactNode }[] = [
    { id: 'chat', label: 'Fan Chat', icon: <ChatIcon className="h-3.5 w-3.5" /> },
    { id: 'predict', label: 'Predict', icon: <TrophyIcon className="h-3.5 w-3.5" /> },
    { id: 'ask', label: 'Ask AI', icon: <SparklesIcon className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <LiveToastStack toasts={toasts} onDismiss={dismissToast} />
      <PlayerModal stats={playerModalStats} onClose={() => setSelectedPlayer(null)} />
      <KeyboardShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-medium text-slate-400 transition hover:text-emerald-300"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          All matches
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {wicketNotif.supported && (
            <button
              type="button"
              onClick={() => void wicketNotif.toggle()}
              aria-pressed={wicketNotif.enabled}
              title={
                wicketNotif.permission === 'denied'
                  ? 'Browser notifications blocked in site settings'
                  : 'Toggle browser alerts for live wickets'
              }
              className={`kb-btn-secondary min-h-[32px] px-2.5 py-1 text-[11px] font-semibold ${
                wicketNotif.enabled ? 'border-emerald-500/40 text-emerald-300' : ''
              }`}
            >
              {wicketNotif.enabled ? 'Alerts On' : 'Wicket Alerts'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            aria-label="Show keyboard shortcuts"
            className="kb-btn-secondary hidden min-h-[32px] px-2.5 py-1 font-mono text-[11px] sm:inline-flex"
          >
            ?
          </button>
          <Link
            href={`/match/${encodeURIComponent(match.matchId)}/rewind`}
            className="kb-btn-secondary min-h-[32px] px-3 py-1 text-xs font-semibold text-emerald-300 hover:border-emerald-500/40"
          >
            <RewindIcon className="h-3.5 w-3.5 text-emerald-400" />
            Rewind Studio
          </Link>
          <span className="rounded-md border border-[#1a253c] bg-[#0c1220] px-2 py-1 font-mono text-[11px] text-slate-400">
            {match.matchId}
          </span>
        </div>
      </div>

      {/* Hero Live Scoreboard */}
      <LiveScoreboard
        match={match}
        stats={liveStats}
        connectionStatus={connectionStatus}
        lastSeq={lastSeq}
        replayedCount={replayedCount}
        latencyMs={latencyMs}
        onSelectPlayer={setSelectedPlayer}
      />

      {/* Live Win Probability Bar */}
      <WinProbabilityCard winProb={winProb} />

      {/* Main Two-Column Match Centre */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div ref={ballFeedRef} className="scroll-mt-20 lg:col-span-7">
          <BallFeed balls={balls} activeCycle={match.cycle} />
        </div>

        <aside className="lg:sticky lg:top-20 lg:col-span-5">
          <div className="kb-card p-4 sm:p-5">
            <div
              role="tablist"
              aria-label="Match centre panels"
              className="mb-4 grid grid-cols-3 gap-1 rounded-xl border border-[#182339] bg-[#070c16] p-1"
            >
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition sm:text-[13px] ${
                      active
                        ? 'bg-emerald-500 text-slate-950 shadow-sm'
                        : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {activeTab === 'chat' && (
              <ChatPanel
                matchId={match.matchId}
                messages={chatMessages}
                isLoading={chatLoading}
                historyError={chatHistoryError}
                chatError={chatError}
                onClearChatError={() => setChatError(null)}
                onSendMessage={handleSendChat}
              />
            )}

            {activeTab === 'predict' && (
              <PredictionPanel
                match={match}
                balls={balls}
                leaderboard={leaderboard}
                leaderboardLoading={leaderboardLoading}
                leaderboardError={leaderboardError}
                onRefreshLeaderboard={() => void refreshLeaderboard(match.cycle)}
              />
            )}

            {activeTab === 'ask' && (
              <AskMatchPanel matchId={match.matchId} inputRef={askInputRef} />
            )}
          </div>
        </aside>
      </div>

      {/* Match Analytics: Worm, Manhattan, Momentum, Partnership, Insights */}
      <MatchAnalyticsCharts
        match={match}
        overPoints={overPoints}
        partnership={partnershipBreakdown}
        insights={matchInsights}
      />

      {/* AI Story of the Match */}
      <MatchStoryCard story={matchStory} />

      {/* Innings Summary (clickable player names open Player Performance Modal) */}
      <InningsSummary
        match={match}
        stats={liveStats}
        onSelectPlayer={setSelectedPlayer}
      />
    </div>
  );
}
