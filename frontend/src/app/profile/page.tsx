'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRightIcon, LogoutIcon } from '@/components/ui/Icons';
import { GuestPrompt, LoadingState } from '@/components/ui/StateBanner';
import { useAuth } from '@/context/AuthContext';

export default function ProfilePage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuth();

  if (isLoading) {
    return (
      <section className="mx-auto max-w-xl px-4 py-14">
        <LoadingState label="Checking your account session..." />
      </section>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <section className="mx-auto max-w-xl px-4 py-14">
        <div className="kb-card p-6 sm:p-8">
          <h1 className="text-xl font-bold text-white">Account</h1>
          <p className="mt-1.5 mb-5 text-sm text-slate-400">
            You are currently browsing as a guest.
          </p>
          <GuestPrompt
            actionLabel="view your profile and manage match activity"
            nextPath="/profile"
          />
        </div>
      </section>
    );
  }

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  return (
    <section className="mx-auto max-w-xl px-4 py-14">
      <div className="kb-card overflow-hidden">
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-emerald-500/80 via-emerald-300/50 to-transparent"
        />

        <div className="p-6 sm:p-8">
          <div className="flex items-center gap-4">
            <span
              aria-hidden="true"
              className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-xl font-black text-slate-950 shadow-sm shadow-emerald-950/50"
            >
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-white">
                {user.name}
              </h1>
              <span className="mt-1 inline-flex items-center rounded-md border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                {user.role}
              </span>
            </div>
          </div>

          <dl className="mt-6 divide-y divide-[#182339] rounded-xl border border-[#1a253c] bg-[#080d18]">
            <div className="flex items-center justify-between px-4 py-3.5 text-sm">
              <dt className="text-slate-400">Display Name</dt>
              <dd className="font-semibold text-white">{user.name}</dd>
            </div>
            <div className="flex items-center justify-between px-4 py-3.5 text-sm">
              <dt className="text-slate-400">Account Role</dt>
              <dd className="font-semibold capitalize text-emerald-300">{user.role}</dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/match/demo" className="kb-btn-primary px-4 py-2.5 text-sm">
              Go to Live Match
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/20"
            >
              <LogoutIcon className="h-4 w-4" />
              Log out
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
