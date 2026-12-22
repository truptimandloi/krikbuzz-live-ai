'use client';

export interface LiveToastItem {
  id: string;
  tone: 'wicket' | 'six' | 'four' | 'milestone';
  title: string;
  subtitle: string;
}

const TONE_CLASSES = {
  wicket: 'border-rose-500/50 bg-[#1c0c14]/95 text-rose-100 shadow-rose-950/60',
  six: 'border-emerald-400/50 bg-[#081d18]/95 text-emerald-100 shadow-emerald-950/60',
  four: 'border-sky-400/50 bg-[#0a1829]/95 text-sky-100 shadow-sky-950/60',
  milestone: 'border-amber-400/50 bg-[#1f1708]/95 text-amber-100 shadow-amber-950/60',
} as const;

export function LiveToastStack({
  toasts,
  onDismiss,
}: {
  toasts: LiveToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Live match notifications"
      className="pointer-events-none fixed right-4 top-20 z-50 flex w-[calc(100%-2rem)] max-w-xs flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={`pointer-events-auto animate-ball-in rounded-xl border px-4 py-3 shadow-xl backdrop-blur-md ${TONE_CLASSES[toast.tone]}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider">
                {toast.title}
              </p>
              <p className="mt-0.5 text-xs opacity-90">{toast.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded px-1 text-xs opacity-70 transition hover:opacity-100"
            >
              ×
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
