'use client';

import { RefreshIcon, TrophyIcon } from '@/components/ui/Icons';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateBanner';
import { useAuth } from '@/context/AuthContext';
import type { LeaderboardEntry } from '@/types/match';

interface LeaderboardCardProps {
  entries: LeaderboardEntry[];
  cycle: number;
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
}

const RANK_BADGE_CLASSES = {
  1: 'border-amber-400/45 bg-amber-400/15 text-amber-200',
  2: 'border-slate-400/40 bg-slate-300/15 text-slate-200',
  3: 'border-orange-500/40 bg-orange-500/15 text-orange-200',
} as const;

export function LeaderboardCard({
  entries,
  cycle,
  isLoading,
  error,
  onRefresh,
}: LeaderboardCardProps) {
  const { user } = useAuth();
  const topEntries = entries.slice(0, 10);

  return (
    <div className="rounded-xl border border-[#1a253c] bg-[#080d18]/80 p-4">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-amber-500/25 bg-amber-500/10 text-amber-300">
            <TrophyIcon className="h-3.5 w-3.5" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-white">Top 10 · Cycle {cycle}</h3>
            <p className="text-[11px] text-slate-400">Ranked by total points</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="kb-btn-secondary min-h-[30px] px-2.5 py-1 text-xs"
        >
          <RefreshIcon className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {isLoading ? (
        <LoadingState label="Loading standings..." />
      ) : error ? (
        <ErrorState message={error} onRetry={onRefresh} />
      ) : topEntries.length === 0 ? (
        <EmptyState
          title="No scored predictions yet"
          description="Points are awarded automatically after 6 legal balls complete."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#182339] text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                <th className="py-2 pr-2">Rank</th>
                <th className="px-2 py-2">Player</th>
                <th className="px-2 py-2 text-right">Hits</th>
                <th className="py-2 pl-2 text-right">Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#131c2e]">
              {topEntries.map((entry) => {
                const isCurrentUser =
                  Boolean(user) &&
                  entry.name.trim().toLowerCase() === user?.name.trim().toLowerCase();
                const rankClass =
                  RANK_BADGE_CLASSES[entry.rank as 1 | 2 | 3] ||
                  'border-[#22304c] bg-[#0e1526] text-slate-300';

                return (
                  <tr
                    key={`${entry.rank}-${entry.name}`}
                    className={
                      isCurrentUser
                        ? 'bg-emerald-500/12 text-white'
                        : 'text-slate-200 hover:bg-slate-900/50'
                    }
                  >
                    <td className="py-2.5 pr-2">
                      <span
                        className={`inline-flex h-6 min-w-[28px] items-center justify-center rounded-md border px-1.5 font-mono text-[11px] font-bold ${rankClass}`}
                      >
                        #{entry.rank}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 font-medium text-white">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="truncate">{entry.name}</span>
                        {isCurrentUser && (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-300">
                            You
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-xs text-slate-300">
                      {entry.correctPredictions}
                    </td>
                    <td className="py-2.5 pl-2 text-right tabular-nums font-bold text-emerald-300">
                      {entry.totalPoints}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
