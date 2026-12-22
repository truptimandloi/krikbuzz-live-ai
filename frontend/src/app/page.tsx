'use client';

import { useCallback, useEffect, useState } from 'react';
import { BackendStatus } from '@/components/BackendStatus';
import { MatchCard } from '@/components/match/MatchCard';
import { RadioIcon, RefreshIcon } from '@/components/ui/Icons';
import {
  EmptyState,
  ErrorState,
  MatchCardSkeleton,
} from '@/components/ui/StateBanner';
import { getMatches } from '@/lib/api/matches';
import type { Match } from '@/types/match';

export default function HomePage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMatches = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getMatches(signal);
      setMatches(data.matches);
    } catch (err: unknown) {
      if (signal?.aborted) {
        return;
      }
      setError(
        err instanceof Error ? err.message : 'Unable to load matches from the backend.'
      );
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadMatches(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadMatches]);

  const liveCount = matches.filter((m) => m.status === 'live').length;

  const featuredMatch =
    matches.find((m) => m.matchId === 'demo' && m.status === 'live') ||
    matches.find((m) => m.matchId === 'demo') ||
    matches.find((m) => m.status === 'live') ||
    null;

  const otherMatches = featuredMatch
    ? matches.filter((m) => m.matchId !== featuredMatch.matchId)
    : matches;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Hero Header */}
      <section className="mb-8 flex flex-col gap-6 border-b border-[#182236] pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300">
            <RadioIcon className="h-3.5 w-3.5" />
            Real-Time Cricket Platform
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">
            Live Cricket. <span className="text-emerald-400">Every Ball.</span> Every Moment.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-400 sm:text-base">
            Follow ball-by-ball updates with instant WebSocket replay, AI commentary, over
            predictions, moderated fan chat, and grounded match Q&amp;A.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isLoading && !error && (
            <div className="inline-flex items-center gap-2 rounded-md border border-[#1e2c45] bg-[#0c1220] px-3 py-1.5 text-xs font-medium text-slate-300">
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  liveCount > 0 ? 'bg-emerald-400 animate-live-pulse' : 'bg-slate-500'
                }`}
              />
              <span className="tabular-nums font-semibold text-white">{liveCount}</span>
              <span>Live</span>
              <span aria-hidden="true" className="text-slate-700">
                |
              </span>
              <span className="tabular-nums font-semibold text-white">{matches.length}</span>
              <span>Total</span>
            </div>
          )}
          <BackendStatus />
          <button
            type="button"
            onClick={() => void loadMatches()}
            disabled={isLoading}
            className="kb-btn-secondary min-h-[32px] px-3 py-1.5 text-xs"
          >
            <RefreshIcon className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </section>

      {/* Match Listings */}
      {isLoading ? (
        <div className="space-y-5">
          <div className="h-3.5 w-36 animate-pulse rounded bg-slate-800/70" />
          <MatchCardSkeleton />
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load matches"
          message={error}
          onRetry={() => void loadMatches()}
        />
      ) : matches.length === 0 ? (
        <EmptyState
          title="No matches available"
          description="Seed the demo match on the backend with npm --prefix backend run seed:demo and refresh."
          icon={<RadioIcon className="h-5 w-5" />}
        />
      ) : (
        <div className="space-y-8">
          {featuredMatch && (
            <section aria-labelledby="featured-heading">
              <div className="mb-3 flex items-center justify-between">
                <h2
                  id="featured-heading"
                  className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400"
                >
                  Featured Live Match
                </h2>
              </div>
              <MatchCard match={featuredMatch} featured />
            </section>
          )}

          {otherMatches.length > 0 && (
            <section aria-labelledby="all-matches-heading">
              <h2
                id="all-matches-heading"
                className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400"
              >
                All Matches
              </h2>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {otherMatches.map((match) => (
                  <MatchCard key={match.id} match={match} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
