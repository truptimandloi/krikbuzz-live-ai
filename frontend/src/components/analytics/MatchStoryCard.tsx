'use client';

import { useState } from 'react';
import { SparklesIcon } from '@/components/ui/Icons';
import type { MatchStoryData } from '@/lib/analytics';

interface MatchStoryCardProps {
  story: MatchStoryData | null;
}

export function MatchStoryCard({ story }: MatchStoryCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <section aria-labelledby="match-story-heading" className="kb-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/12 text-emerald-300">
            <SparklesIcon className="h-4 w-4" />
          </span>
          <div>
            <h2 id="match-story-heading" className="text-base font-bold text-white">
              Story of the Match
            </h2>
            <p className="text-xs text-slate-400">
              Phase-by-phase summary generated from persisted ball records
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          disabled={!story}
          className="kb-btn-primary min-h-[38px] px-4 py-2 text-xs sm:text-sm"
        >
          <SparklesIcon className="h-4 w-4" />
          {expanded ? 'Hide Story' : 'Tell me the Story'}
        </button>
      </div>

      {!story && (
        <p className="mt-3 text-xs text-slate-500">
          Story mode unlocks as soon as the first delivery is recorded.
        </p>
      )}

      {story && expanded && (
        <div className="animate-ball-in mt-5 grid grid-cols-1 gap-3 border-t border-[#182339] pt-5 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: 'Powerplay (1–6)', text: story.powerplay, tone: 'text-emerald-300' },
            { label: 'Middle Overs (7–15)', text: story.middleOvers, tone: 'text-sky-300' },
            { label: 'Death Overs (16–20)', text: story.deathOvers, tone: 'text-amber-300' },
            { label: 'Turning Point', text: story.turningPoint, tone: 'text-rose-300' },
            { label: 'Player of Moment', text: story.playerOfMoment, tone: 'text-emerald-200' },
          ].map((item) => (
            <div key={item.label} className="kb-inset p-3.5">
              <p className={`text-[10px] font-bold uppercase tracking-[0.14em] ${item.tone}`}>
                {item.label}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{item.text}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
