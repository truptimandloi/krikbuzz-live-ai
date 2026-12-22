'use client';

import { useMemo, useState } from 'react';
import { RadioIcon, SparklesIcon } from '@/components/ui/Icons';
import { EmptyState } from '@/components/ui/StateBanner';
import { getDeliveryBadge } from '@/lib/cricket';
import type { Ball } from '@/types/match';

interface BallFeedProps {
  balls: Ball[];
  activeCycle: number;
}

const TONE_BADGE_CLASSES = {
  wicket: 'border-rose-500/45 bg-rose-500/18 text-rose-200',
  six: 'border-emerald-400/45 bg-emerald-500/18 text-emerald-200',
  four: 'border-sky-400/45 bg-sky-500/18 text-sky-200',
  extra: 'border-amber-400/40 bg-amber-500/14 text-amber-200',
  runs: 'border-[#2b3b5c] bg-[#141f35] text-slate-100',
  dot: 'border-[#1f2b44] bg-[#0b1220] text-slate-400',
} as const;

const TONE_ROW_CLASSES = {
  wicket: 'border-rose-500/25 bg-rose-950/15',
  six: 'border-emerald-500/25 bg-emerald-950/15',
  four: 'border-sky-500/25 bg-sky-950/12',
  extra: 'border-amber-500/20 bg-amber-950/10',
  runs: 'border-[#19243a] bg-[#0a101d]',
  dot: 'border-[#162034] bg-[#090e1a]',
} as const;

export function BallFeed({ balls, activeCycle }: BallFeedProps) {
  const [scope, setScope] = useState<'current' | 'all'>('current');

  const visibleBalls = useMemo(() => {
    const filtered =
      scope === 'current' ? balls.filter((ball) => ball.cycle === activeCycle) : balls;
    return [...filtered].sort((a, b) => b.seq - a.seq);
  }, [balls, scope, activeCycle]);

  const hasHistorical = useMemo(
    () => balls.some((ball) => ball.cycle !== activeCycle),
    [balls, activeCycle]
  );

  const latestSeq = visibleBalls.length > 0 ? visibleBalls[0].seq : null;

  return (
    <section aria-labelledby="ball-feed-heading" className="kb-card flex flex-col p-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#182339] pb-4">
        <div>
          <h2 id="ball-feed-heading" className="text-base font-bold text-white">
            Ball-by-Ball Commentary
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            <span className="tabular-nums font-medium text-slate-300">
              {visibleBalls.length}
            </span>{' '}
            deliver{visibleBalls.length === 1 ? 'y' : 'ies'} · Latest first
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#1d2a42] bg-[#080d18] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setScope('current')}
            className={`rounded-md px-3 py-1.5 font-medium transition ${
              scope === 'current'
                ? 'bg-emerald-500/18 text-emerald-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Cycle {activeCycle}
          </button>
          <button
            type="button"
            onClick={() => setScope('all')}
            disabled={!hasHistorical && scope !== 'all'}
            className={`rounded-md px-3 py-1.5 font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
              scope === 'all'
                ? 'bg-emerald-500/18 text-emerald-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            All Cycles
          </button>
        </div>
      </div>

      {visibleBalls.length === 0 ? (
        <EmptyState
          title="Waiting for the next delivery"
          description="Deliveries will stream in automatically as the backend simulator records them."
          icon={<RadioIcon className="h-5 w-5" />}
        />
      ) : (
        <ol className="kb-scroll relative max-h-[660px] space-y-2.5 overflow-y-auto pr-1.5">
          {visibleBalls.map((ball) => {
            const badge = getDeliveryBadge(ball);
            const isLatest = ball.seq === latestSeq;
            const isHighlight =
              badge.tone === 'wicket' || badge.tone === 'six' || badge.tone === 'four';

            return (
              <li
                key={ball.seq}
                className={`animate-ball-in rounded-xl border p-3.5 transition ${TONE_ROW_CLASSES[badge.tone]} ${
                  isLatest ? 'ring-1 ring-emerald-500/25' : ''
                }`}
              >
                <div className="flex items-start gap-3.5">
                  {/* Over & Outcome Column */}
                  <div className="flex w-11 shrink-0 flex-col items-center gap-1.5 pt-0.5">
                    <span
                      aria-label={badge.label}
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border text-xs font-extrabold ${
                        TONE_BADGE_CLASSES[badge.tone]
                      } ${isHighlight ? 'shadow-sm' : ''}`}
                    >
                      {badge.shortLabel}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-slate-400">
                      {ball.over}.{ball.ball}
                    </span>
                  </div>

                  {/* Delivery Details */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${TONE_BADGE_CLASSES[badge.tone]}`}
                      >
                        {badge.label}
                      </span>
                      {isLatest && (
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                          Latest
                        </span>
                      )}
                      <span className="text-xs font-semibold text-slate-100">
                        {ball.bowler}
                        <span className="mx-1 font-normal text-slate-500">to</span>
                        {ball.batsman}
                      </span>
                      <span className="ml-auto font-mono text-[10px] text-slate-500">
                        C{ball.cycle} · Inn {ball.innings} · #{ball.seq}
                      </span>
                    </div>

                    <p className="mt-2 text-sm leading-relaxed text-slate-200">
                      {ball.commentary}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span className="rounded bg-[#0d1526] px-2 py-0.5 font-mono text-slate-300">
                        {ball.runs} run{ball.runs === 1 ? '' : 's'}
                      </span>
                      {ball.extras > 0 && (
                        <span className="rounded border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-amber-200">
                          +{ball.extras} {ball.extraType}
                        </span>
                      )}
                      {ball.wicket?.isWicket && ball.wicket.playerOut && (
                        <span className="rounded border border-rose-500/30 bg-rose-500/12 px-2 py-0.5 font-semibold text-rose-200">
                          Out: {ball.wicket.playerOut} ({ball.wicket.kind})
                        </span>
                      )}
                      {ball.commentarySource === 'ai' && (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                          <SparklesIcon className="h-3 w-3" />
                          AI Commentary
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
