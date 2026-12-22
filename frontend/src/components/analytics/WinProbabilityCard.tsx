'use client';

import type { WinProbabilityResult } from '@/lib/analytics';

interface WinProbabilityCardProps {
  winProb: WinProbabilityResult;
}

export function WinProbabilityCard({ winProb }: WinProbabilityCardProps) {
  return (
    <section
      aria-label="Live win probability"
      className="kb-card border-[#1a2b3d] bg-gradient-to-r from-[#0b1322] via-[#0c1220] to-[#0a1a18] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
            Live Model
          </span>
          <h2 className="text-sm font-bold text-white">Win Probability</h2>
        </div>
        <span className="text-[11px] text-slate-400">{winProb.basis}</span>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-4">
        <div>
          <span className="font-mono text-xs font-semibold uppercase tracking-wide text-emerald-300">
            {winProb.battingTeam}
          </span>
          <p className="tabular-nums text-2xl font-black text-white">
            {winProb.battingPercent}%
          </p>
        </div>

        <div className="text-right">
          <span className="font-mono text-xs font-semibold uppercase tracking-wide text-amber-300">
            {winProb.bowlingTeam}
          </span>
          <p className="tabular-nums text-2xl font-black text-slate-200">
            {winProb.bowlingPercent}%
          </p>
        </div>
      </div>

      {/* Animated Probability Split Bar */}
      <div
        role="progressbar"
        aria-valuenow={winProb.battingPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${winProb.battingTeam} win probability ${winProb.battingPercent}%`}
        className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-800/90"
      >
        <div
          className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-700 ease-out"
          style={{ width: `${winProb.battingPercent}%` }}
        />
        <div
          className="h-full bg-gradient-to-r from-amber-500/90 to-amber-400 transition-all duration-700 ease-out"
          style={{ width: `${winProb.bowlingPercent}%` }}
        />
      </div>
    </section>
  );
}
