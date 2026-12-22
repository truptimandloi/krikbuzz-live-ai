'use client';

import { useEffect, useMemo, useRef } from 'react';
import { getDeliveryBadge } from '@/lib/cricket';
import type { Ball, RewindSnapshot } from '@/types/match';

interface RewindTimelineProps {
  snapshots: RewindSnapshot[];
  selectedSeq: number | null;
  cycles: number[];
  selectedCycle: number | 'all';
  onSelectCycle: (cycle: number | 'all') => void;
  onSelectSeq: (seq: number) => void;
}

const MARKER_CLASSES = {
  wicket: 'border-rose-500/60 bg-rose-500/20 text-rose-100',
  six: 'border-emerald-400/60 bg-emerald-500/22 text-emerald-100',
  four: 'border-sky-400/60 bg-sky-500/20 text-sky-100',
  extra: 'border-amber-400/50 bg-amber-500/18 text-amber-100',
  runs: 'border-[#2c3d5e] bg-[#141f35] text-slate-100',
  dot: 'border-[#1f2b44] bg-[#0b1120] text-slate-400',
} as const;

interface OverGroup {
  key: string;
  cycle: number;
  innings: number;
  over: number;
  items: RewindSnapshot[];
}

export function RewindTimeline({
  snapshots,
  selectedSeq,
  cycles,
  selectedCycle,
  onSelectCycle,
  onSelectSeq,
}: RewindTimelineProps) {
  const activeMarkerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeMarkerRef.current?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [selectedSeq]);

  const overGroups = useMemo<OverGroup[]>(() => {
    const groups: OverGroup[] = [];
    for (const snap of snapshots) {
      const key = `${snap.cycle}-${snap.innings}-${snap.over}`;
      const last = groups[groups.length - 1];
      if (last && last.key === key) {
        last.items.push(snap);
      } else {
        groups.push({
          key,
          cycle: snap.cycle,
          innings: snap.innings,
          over: snap.over,
          items: [snap],
        });
      }
    }
    return groups;
  }, [snapshots]);

  const currentIndex = useMemo(() => {
    if (selectedSeq === null) return 0;
    const idx = snapshots.findIndex((s) => s.seq === selectedSeq);
    return idx >= 0 ? idx : 0;
  }, [snapshots, selectedSeq]);

  return (
    <section aria-label="Interactive ball-by-ball timeline" className="kb-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-white">Interactive Delivery Timeline</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Click any delivery or drag the scrubber to inspect the exact scoreboard snapshot.
          </p>
        </div>

        {/* Cycle Filter */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#1d2a42] bg-[#080d18] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => onSelectCycle('all')}
            className={`rounded-md px-2.5 py-1 font-medium transition ${
              selectedCycle === 'all'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            All Cycles
          </button>
          {cycles.map((cycle) => (
            <button
              key={cycle}
              type="button"
              onClick={() => onSelectCycle(cycle)}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                selectedCycle === cycle
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Cycle {cycle}
            </button>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Wicket (W)
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Six (6)
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Four (4)
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Wide / No-Ball / Bye
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-500" /> Dot / Runs
        </span>
      </div>

      {/* Horizontal Over-Grouped Markers */}
      <div className="kb-scroll flex gap-3 overflow-x-auto rounded-xl border border-[#162033] bg-[#070c16] p-3">
        {overGroups.map((group) => (
          <div
            key={group.key}
            className="flex shrink-0 flex-col gap-2 rounded-lg border border-[#1a253c] bg-[#0c1220] px-3 py-2.5"
          >
            <div className="flex items-center justify-between gap-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <span>
                C{group.cycle} · I{group.innings} · Ov {group.over}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {group.items.map((snap) => {
                const badge = getDeliveryBadge(snap as unknown as Ball);
                const isSelected = snap.seq === selectedSeq;
                return (
                  <button
                    key={snap.seq}
                    ref={isSelected ? activeMarkerRef : null}
                    type="button"
                    onClick={() => onSelectSeq(snap.seq)}
                    aria-label={`Cycle ${snap.cycle}, innings ${snap.innings}, over ${snap.over}.${snap.ball}, sequence ${snap.seq}: ${badge.label}`}
                    aria-pressed={isSelected}
                    title={`#${snap.seq} (${snap.over}.${snap.ball}) ${badge.label} — ${snap.batsman}: ${snap.commentary}`}
                    className={`relative flex h-9 min-w-[36px] flex-col items-center justify-center rounded-full border px-1.5 text-[11px] font-extrabold transition ${
                      MARKER_CLASSES[badge.tone]
                    } ${
                      isSelected
                        ? 'scale-110 ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#0c1220]'
                        : 'hover:scale-105 hover:brightness-115'
                    }`}
                  >
                    {badge.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Range Scrubber */}
      {snapshots.length > 1 && (
        <div className="mt-4 flex items-center gap-3">
          <span className="font-mono text-[11px] text-slate-500">
            #{snapshots[0].seq}
          </span>
          <label htmlFor="rewind-scrubber" className="sr-only">
            Timeline scrubber
          </label>
          <input
            id="rewind-scrubber"
            type="range"
            min={0}
            max={snapshots.length - 1}
            step={1}
            value={currentIndex}
            onChange={(e) => {
              const idx = Number(e.target.value);
              const target = snapshots[idx];
              if (target) onSelectSeq(target.seq);
            }}
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-lg bg-[#1d2b45] accent-emerald-500"
          />
          <span className="font-mono text-[11px] text-slate-500">
            #{snapshots[snapshots.length - 1].seq}
          </span>
        </div>
      )}
    </section>
  );
}
