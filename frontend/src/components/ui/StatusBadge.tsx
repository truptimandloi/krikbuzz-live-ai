import type { MatchStatus } from '@/types/match';
import type { ConnectionStatus } from '@/types/socket';

export function MatchStatusBadge({ status }: { status: MatchStatus }) {
  if (status === 'live') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-live-pulse"
        />
        Live
      </span>
    );
  }

  if (status === 'completed') {
    return (
      <span className="inline-flex items-center rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
        Completed
      </span>
    );
  }

  return (
    <span className="inline-flex items-center rounded-md border border-sky-500/35 bg-sky-500/12 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
      Upcoming
    </span>
  );
}

export function ConnectionBadge({ status }: { status: ConnectionStatus }) {
  const styles: Record<
    ConnectionStatus,
    { label: string; dotClass: string; badgeClass: string }
  > = {
    connected: {
      label: 'Connected · Live',
      dotClass: 'bg-emerald-400 animate-live-pulse',
      badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    },
    caught_up: {
      label: 'Back to live',
      dotClass: 'bg-emerald-400',
      badgeClass: 'border-emerald-400/45 bg-emerald-500/18 text-emerald-200',
    },
    connecting: {
      label: 'Connecting...',
      dotClass: 'bg-amber-400 animate-pulse',
      badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
    },
    reconnecting: {
      label: 'Reconnecting...',
      dotClass: 'bg-amber-400 animate-pulse',
      badgeClass: 'border-amber-500/35 bg-amber-500/14 text-amber-200',
    },
    syncing: {
      label: 'Syncing missed deliveries...',
      dotClass: 'bg-sky-400 animate-pulse',
      badgeClass: 'border-sky-500/35 bg-sky-500/12 text-sky-200',
    },
    disconnected: {
      label: 'Connection lost',
      dotClass: 'bg-rose-400',
      badgeClass: 'border-rose-500/35 bg-rose-500/10 text-rose-200',
    },
    error: {
      label: 'Connection error',
      dotClass: 'bg-rose-400',
      badgeClass: 'border-rose-500/35 bg-rose-500/10 text-rose-200',
    },
  };

  const config = styles[status];

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium ${config.badgeClass}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${config.dotClass}`} />
      {config.label}
    </span>
  );
}
