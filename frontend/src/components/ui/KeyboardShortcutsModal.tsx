'use client';

import { useEffect } from 'react';

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { key: 'Space', desc: 'Scroll to latest ball in feed' },
  { key: '/', desc: 'Open & focus Ask the Match AI' },
  { key: 'C', desc: 'Switch to Fan Chat tab' },
  { key: 'P', desc: 'Switch to Predict & Rank tab' },
  { key: 'R', desc: 'Open Match Rewind Studio' },
  { key: '?', desc: 'Toggle keyboard shortcuts help' },
  { key: 'Esc', desc: 'Close active modal or overlay' },
];

export function KeyboardShortcutsModal({ open, onClose }: KeyboardShortcutsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="kb-card animate-ball-in w-full max-w-sm overflow-hidden border-[#283a5b] p-5"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="shortcuts-title" className="text-base font-bold text-white">
            Keyboard Shortcuts
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#243350] px-2 py-0.5 text-xs text-slate-300 hover:text-white"
          >
            Esc
          </button>
        </div>

        <ul className="divide-y divide-[#182339]">
          {SHORTCUTS.map((item) => (
            <li
              key={item.key}
              className="flex items-center justify-between gap-4 py-2.5 text-sm"
            >
              <span className="text-slate-300">{item.desc}</span>
              <kbd className="shrink-0 rounded-md border border-[#2a3b5e] bg-[#080d18] px-2 py-0.5 font-mono text-xs font-bold text-emerald-300">
                {item.key}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
