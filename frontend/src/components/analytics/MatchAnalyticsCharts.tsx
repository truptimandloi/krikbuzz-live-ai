'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SparklesIcon } from '@/components/ui/Icons';
import { EmptyState } from '@/components/ui/StateBanner';
import type { OverPoint, PartnershipBreakdown } from '@/lib/analytics';
import type { Match } from '@/types/match';

interface MatchAnalyticsChartsProps {
  match: Match;
  overPoints: OverPoint[];
  partnership: PartnershipBreakdown;
  insights: string[];
}

const MOMENTUM_STYLES = {
  surge: 'bg-emerald-500 border-emerald-300/60',
  balanced: 'bg-amber-400/90 border-amber-200/50',
  bowling: 'bg-rose-500 border-rose-300/60',
} as const;

export function MatchAnalyticsCharts({
  match,
  overPoints,
  partnership,
  insights,
}: MatchAnalyticsChartsProps) {
  const hasData = overPoints.length > 0;
  const maxPartnership = Math.max(partnership.highestRuns, partnership.currentRuns, 1);
  const currentPct = Math.min(100, Math.round((partnership.currentRuns / maxPartnership) * 100));

  const hasInn2 = overPoints.some((p) => p.innings2Cumulative !== null);

  return (
    <section aria-labelledby="analytics-heading" className="kb-card p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#182339] pb-4">
        <div>
          <h2 id="analytics-heading" className="text-base font-bold text-white">
            Match Analytics
          </h2>
          <p className="text-xs text-slate-400">
            Worm graph, Manhattan chart, momentum, partnerships &amp; data-backed insights
            (Cycle {match.cycle})
          </p>
        </div>
        <span className="rounded-md border border-[#22304c] bg-[#080d18] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
          Real DB Telemetry
        </span>
      </div>

      {!hasData ? (
        <EmptyState
          title="Analytics warming up"
          description="Worm graph, Manhattan chart, and momentum indicators populate automatically as overs are bowled."
        />
      ) : (
        <div className="space-y-5">
          {/* Worm & Manhattan Charts */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Worm Graph */}
            <div className="kb-inset p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-300">
                  Worm Graph (Cumulative Runs)
                </h3>
                <div className="flex items-center gap-3 text-[10px] text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" /> Inn 1
                  </span>
                  {hasInn2 && (
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-amber-400" /> Inn 2
                    </span>
                  )}
                </div>
              </div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={overPoints} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke="#1a253c" strokeDasharray="3 3" />
                    <XAxis dataKey="overLabel" stroke="#64748b" fontSize={11} tickLine={false} />
                    <YAxis stroke="#64748b" fontSize={11} tickLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0c1220',
                        borderColor: '#263554',
                        borderRadius: '0.625rem',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="innings1Cumulative"
                      name="Innings 1"
                      stroke="#34d399"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: '#34d399' }}
                      connectNulls={false}
                      isAnimationActive={false}
                    />
                    {hasInn2 && (
                      <Line
                        type="monotone"
                        dataKey="innings2Cumulative"
                        name="Innings 2"
                        stroke="#fbbf24"
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: '#fbbf24' }}
                        connectNulls={false}
                        isAnimationActive={false}
                      />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Manhattan Chart */}
            <div className="kb-inset p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-300">
                  Manhattan (Runs / Over)
                </h3>
                <span className="inline-flex items-center gap-1.5 text-[10px] text-slate-400">
                  <span className="h-2 w-2 rounded-sm bg-rose-500" /> Wicket over
                </span>
              </div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={overPoints.map((p) => ({
                      ...p,
                      activeRuns:
                        match.currentInnings === 2
                          ? (p.innings2Runs ?? 0)
                          : (p.innings1Runs ?? 0),
                    }))}
                    margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid stroke="#1a253c" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="overLabel" stroke="#64748b" fontSize={11} tickLine={false} />
                    <YAxis stroke="#64748b" fontSize={11} tickLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0c1220',
                        borderColor: '#263554',
                        borderRadius: '0.625rem',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                    />
                    <Bar
                      dataKey="activeRuns"
                      name={`Inn ${match.currentInnings} Runs`}
                      radius={[5, 5, 0, 0]}
                      isAnimationActive={false}
                    >
                      {overPoints.map((point) => (
                        <Cell
                          key={point.overLabel}
                          fill={point.wickets > 0 ? '#f43f5e' : '#10b981'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Momentum + Partnership + Insights Row */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Match Momentum */}
            <div className="kb-inset p-4">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-slate-300">
                Match Momentum
              </h3>
              <div className="flex flex-wrap gap-1.5" aria-label="Over-by-over momentum">
                {overPoints
                  .filter((p) =>
                    match.currentInnings === 2
                      ? p.innings2Runs !== null
                      : p.innings1Runs !== null
                  )
                  .map((point) => {
                    const runs =
                      match.currentInnings === 2
                        ? (point.innings2Runs ?? 0)
                        : (point.innings1Runs ?? 0);
                    return (
                      <span
                        key={point.overLabel}
                        title={`${point.overLabel}: ${runs} runs, ${point.wickets} wkt(s)`}
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-md border text-[10px] font-bold text-slate-950 ${MOMENTUM_STYLES[point.momentum]}`}
                      >
                        {point.overNumber}
                      </span>
                    );
                  })}
              </div>
              <div className="mt-3 flex flex-wrap gap-3 text-[10px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-emerald-500" /> Surge (10+)
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-amber-400" /> Even (6–9)
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-rose-500" /> Wicket / Tight
                </span>
              </div>
            </div>

            {/* Partnership Card */}
            <div className="kb-inset p-4">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-slate-300">
                Partnership Tracker
              </h3>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-2xl font-extrabold tabular-nums text-white">
                  {partnership.currentRuns}
                  <span className="ml-1.5 text-xs font-medium text-slate-400">
                    runs ({partnership.currentBalls}b)
                  </span>
                </p>
                <span className="text-[11px] font-medium text-emerald-300">Current</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-300 transition-all duration-500"
                  style={{ width: `${currentPct}%` }}
                />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-[#1d2a42] bg-[#0c1220] px-2.5 py-1.5">
                  <dt className="text-[10px] uppercase tracking-wider text-slate-500">Highest</dt>
                  <dd className="tabular-nums font-bold text-white">
                    {partnership.highestRuns} ({partnership.highestBalls}b)
                  </dd>
                </div>
                <div className="rounded-lg border border-[#1d2a42] bg-[#0c1220] px-2.5 py-1.5">
                  <dt className="text-[10px] uppercase tracking-wider text-slate-500">Average</dt>
                  <dd className="tabular-nums font-bold text-white">{partnership.averageRuns}</dd>
                </div>
              </dl>
            </div>

            {/* Grounded AI Match Insights */}
            <div className="kb-inset p-4">
              <div className="mb-2.5 flex items-center gap-1.5">
                <SparklesIcon className="h-3.5 w-3.5 text-emerald-400" />
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-300">
                  Match Insights
                </h3>
              </div>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-200">
                {insights.map((line) => (
                  <li
                    key={line}
                    className="rounded-lg border border-[#1a253c] bg-[#0c1220] px-2.5 py-1.5"
                  >
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
