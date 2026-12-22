import Link from 'next/link';
import { AlertIcon, LockIcon } from './Icons';

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[#1a253c] bg-[#080d18]/70 px-6 py-10 text-center"
    >
      <span
        aria-hidden="true"
        className="h-5 w-5 animate-spin rounded-full border-2 border-slate-700 border-t-emerald-400"
      />
      <p className="text-sm text-slate-300">{label}</p>
    </div>
  );
}

export function MatchCardSkeleton() {
  return (
    <div className="kb-card animate-pulse p-6" aria-hidden="true">
      <div className="flex items-center justify-between">
        <div className="h-5 w-20 rounded bg-slate-800" />
        <div className="h-4 w-28 rounded bg-slate-800/80" />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-slate-800" />
          <div className="space-y-2">
            <div className="h-4 w-24 rounded bg-slate-800" />
            <div className="h-3 w-14 rounded bg-slate-800/70" />
          </div>
        </div>
        <div className="hidden h-4 w-6 rounded bg-slate-800/60 sm:block" />
        <div className="flex items-center justify-end gap-3">
          <div className="space-y-2 text-right">
            <div className="ml-auto h-4 w-24 rounded bg-slate-800" />
            <div className="ml-auto h-3 w-14 rounded bg-slate-800/70" />
          </div>
          <div className="h-11 w-11 rounded-xl bg-slate-800" />
        </div>
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-slate-800/70 pt-4">
        <div className="h-4 w-44 rounded bg-slate-800/70" />
        <div className="h-9 w-28 rounded-lg bg-slate-800" />
      </div>
    </div>
  );
}

export function ScoreboardSkeleton() {
  return (
    <div className="kb-card animate-pulse p-6" aria-hidden="true">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/70 pb-4">
        <div className="flex gap-2">
          <div className="h-5 w-16 rounded bg-slate-800" />
          <div className="h-5 w-20 rounded bg-slate-800/70" />
        </div>
        <div className="h-5 w-24 rounded bg-slate-800/70" />
      </div>
      <div className="mt-6 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="space-y-3">
          <div className="h-4 w-48 rounded bg-slate-800/70" />
          <div className="h-10 w-64 rounded bg-slate-800" />
          <div className="h-3.5 w-56 rounded bg-slate-800/60" />
        </div>
        <div className="flex gap-3">
          <div className="h-14 w-24 rounded-xl bg-slate-800/70" />
          <div className="h-14 w-24 rounded-xl bg-slate-800/70" />
        </div>
      </div>
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center rounded-xl border border-rose-500/30 bg-rose-500/8 px-5 py-7 text-center"
    >
      <span className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/15 text-rose-300">
        <AlertIcon className="h-4 w-4" />
      </span>
      <p className="text-sm font-semibold text-rose-100">{title}</p>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-rose-200/85 sm:text-sm">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center rounded-lg border border-rose-400/35 bg-rose-500/20 px-3.5 py-1.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/30"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#243350] bg-[#080d18]/60 px-6 py-10 text-center">
      {icon && (
        <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900 text-slate-400">
          {icon}
        </span>
      )}
      <p className="text-sm font-semibold text-slate-200">{title}</p>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-400 sm:text-sm">
        {description}
      </p>
    </div>
  );
}

export function GuestPrompt({
  actionLabel,
  nextPath,
}: {
  actionLabel: string;
  nextPath?: string;
}) {
  const loginHref = nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : '/login';
  const signupHref = nextPath ? `/signup?next=${encodeURIComponent(nextPath)}` : '/signup';

  return (
    <div className="rounded-xl border border-[#22304c] bg-[#09101d] p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
          <LockIcon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">Sign in required</p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
            Log in or create a free account to {actionLabel}.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Link href={loginHref} className="kb-btn-primary px-3.5 py-1.5 text-xs">
              Log in
            </Link>
            <Link href={signupHref} className="kb-btn-secondary px-3.5 py-1.5 text-xs">
              Create account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
