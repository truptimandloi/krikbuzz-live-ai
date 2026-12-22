'use client';

import { useEffect } from 'react';
import type { PlayerDetailStats } from '@/lib/analytics';

interface PlayerModalProps {
  stats: PlayerDetailStats | null;
  onClose: () => void;
}

const FORM_CHIP_CLASS = (token: string) => {
  if (token === 'W') return 'border-rose-500/45 bg-rose-500/20 text-rose-200';
  if (token === '6') return 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200';
  if (token === '4') return 'border-sky-400/45 bg-sky-500/20 text-sky-200';
  if (token === 'WD' || token === 'NB' || token === 'B' || token === 'LB') {
    return 'border-amber-400/40 bg-amber-500/15 text-amber-200';
  }
  return 'border-[#253554] bg-[#0f172a] text-slate-200';
};

export function PlayerModal({ stats, onClose }: PlayerModalProps) {
  useEffect(() => {
    if (!stats) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stats, onClose]);

  if (!stats) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="kb-card animate-ball-in w-full max-w-md overflow-hidden border-[#283a5b]"
      >
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-emerald-500 via-emerald-300/60 to-transparent"
        />

        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-base font-black text-slate-950"
              >
                {stats.name.slice(0, 1).toUpperCase()}
              </span>
              <div>
                <h2 id="player-modal-title" className="text-lg font-bold text-white">
                  {stats.name}
                </h2>
                <p className="text-xs text-slate-400">
                  {stats.batting ? stats.batting.dismissalText : 'Current innings performance'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close player card"
              className="rounded-lg border border-[#243350] px-2.5 py-1 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white"
            >
              Esc
            </button>
          </div>

          {stats.batting && (
            <div className="kb-inset mt-5 p-4">
              <p className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                Batting (Current Innings)
              </p>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-[#0c1220] p-2">
                  <p className="text-[10px] text-slate-400">Runs</p>
                  <p className="tabular-nums text-lg font-extrabold text-white">
                    {stats.batting.runs}
                  </p>
                </div>
                <div className="rounded-lg bg-[#0c1220] p-2">
                  <p className="text-[10px] text-slate-400">Strike Rate</p>
                  <p className="tabular-nums text-lg font-extrabold text-emerald-300">
                    {stats.batting.strikeRate}
                  </p>
                </div>
                <div className="rounded-lg bg-[#0c1220] p-2">
                  <p className="text-[10px] text-slate-400">Balls</p>
                  <p className="tabular-nums text-lg font-extrabold text-white">
                    {stats.batting.ballsFaced}
                  </p>
                </div>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-[#1a253c] bg-[#0c1220] px-3 py-1.5 flex justify-between">
                  <span className="text-slate-400">Boundary %</span>
                  <span className="font-semibold text-sky-300">
                    {stats.batting.boundaryPercent}
                  </span>
                </div>
                <div className="rounded-lg border border-[#1a253c] bg-[#0c1220] px-3 py-1.5 flex justify-between">
                  <span className="text-slate-400">Running %</span>
                  <span className="font-semibold text-slate-100">
                    {stats.batting.runningPercent}
                  </span>
                </div>
              </div>
              <div className="mt-3">
                <p className="mb-1.5 text-[10px] uppercase tracking-wider text-slate-500">
                  Recent Form
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {stats.batting.recentForm.map((tok, idx) => (
                    <span
                      key={`${tok}-${idx}`}
                      className={`inline-flex h-7 min-w-[28px] items-center justify-center rounded-md border px-1.5 font-mono text-[11px] font-bold ${FORM_CHIP_CLASS(tok)}`}
                    >
                      {tok}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {stats.bowling && (
            <div className="kb-inset mt-4 p-4">
              <p className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-300">
                Bowling (Current Innings)
              </p>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-lg bg-[#0c1220] p-2">
                  <p className="text-[10px] text-slate-400">Overs</p>
                  <p className="tabular-nums text-sm font-bold text-white">
                    {stats.bowling.overs}
                  </p>
                </div>
                <div className="rounded-lg bg-[#0c1220] p-2">
                  <p className="text-[10px] text-slate-400">Runs</p>
                  <p className="tabular-nums text-sm font-bold text-white">
                    {stats.bowling.runsConceded}
                  </p>
                </div>
                <div className="rounded-lg bg-[#0c1220] p-2">
                  <p className="text-[10px] text-slate-400">Wkts</p>
                  <p className="tabular-nums text-sm font-bold text-rose-300">
                    {stats.bowling.wickets}
                  </p>
                </div>
                <div className="rounded-lg bg-[#0c1220] p-2">
                  <p className="text-[10px] text-slate-400">Econ</p>
                  <p className="tabular-nums text-sm font-bold text-emerald-300">
                    {stats.bowling.economy}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {stats.bowling.recentForm.map((tok, idx) => (
                  <span
                    key={`${tok}-${idx}`}
                    className={`inline-flex h-7 min-w-[28px] items-center justify-center rounded-md border px-1.5 font-mono text-[11px] font-bold ${FORM_CHIP_CLASS(tok)}`}
                  >
                    {tok}
                  </span>
                ))}
              </div>
            </div>
          )}

          {!stats.batting && !stats.bowling && (
            <p className="mt-4 text-sm text-slate-400">
              No recorded deliveries for this player in the active innings yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
