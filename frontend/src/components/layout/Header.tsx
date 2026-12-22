'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BrandMark, LogoutIcon, RadioIcon } from '@/components/ui/Icons';
import { useAuth } from '@/context/AuthContext';

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuth();

  const handleLogout = () => {
    logout();
    if (pathname === '/profile') {
      router.push('/');
    }
  };

  const isMatchesActive = pathname === '/';
  const isCentreActive = pathname.startsWith('/match/');
  const isProfileActive = pathname === '/profile';

  const navLinkClass = (active: boolean) =>
    `relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
      active
        ? 'text-white'
        : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#182236] bg-[#06090f]/88 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="group flex items-center gap-2.5">
            <BrandMark className="h-8 w-8 transition group-hover:brightness-110" />
            <div className="flex flex-col leading-none">
              <span className="text-sm font-extrabold tracking-tight text-white sm:text-base">
                Krikbuzz <span className="text-emerald-400">Live</span>
              </span>
              <span className="hidden text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500 sm:block">
                Match Centre
              </span>
            </div>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 sm:flex">
            <Link href="/" className={navLinkClass(isMatchesActive)}>
              Matches
              {isMatchesActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-3 -bottom-[13px] h-[2px] rounded-full bg-emerald-400"
                />
              )}
            </Link>
            <Link href="/match/demo" className={navLinkClass(isCentreActive)}>
              <RadioIcon
                className={`h-3.5 w-3.5 ${isCentreActive ? 'text-emerald-400' : 'text-slate-500'}`}
              />
              Live Centre
              {isCentreActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-3 -bottom-[13px] h-[2px] rounded-full bg-emerald-400"
                />
              )}
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {isLoading ? (
            <span className="h-9 w-24 animate-pulse rounded-lg bg-slate-800/70" />
          ) : isAuthenticated && user ? (
            <>
              <Link
                href="/profile"
                className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition sm:px-3 sm:text-sm ${
                  isProfileActive
                    ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-200'
                    : 'border-[#23314d] bg-[#0c1220] text-slate-200 hover:border-slate-600 hover:text-white'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500/20 text-[11px] font-bold text-emerald-300"
                >
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="max-w-[100px] truncate sm:max-w-[140px]">
                  {user.name}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Log out"
                title="Log out"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#23314d] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200 sm:px-3 sm:text-sm"
              >
                <LogoutIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Log out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800/60 hover:text-white sm:text-sm"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="kb-btn-primary px-3.5 py-2 text-xs sm:text-sm"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Compact mobile navigation strip */}
      <nav
        aria-label="Mobile"
        className="flex items-center gap-1 border-t border-[#151e30] px-4 py-1.5 sm:hidden"
      >
        <Link
          href="/"
          className={`inline-flex min-h-[36px] items-center rounded-md px-3 text-xs font-medium transition ${
            isMatchesActive
              ? 'bg-emerald-500/15 text-emerald-300'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Matches
        </Link>
        <Link
          href="/match/demo"
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 text-xs font-medium transition ${
            isCentreActive
              ? 'bg-emerald-500/15 text-emerald-300'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <RadioIcon className="h-3.5 w-3.5" />
          Live Centre
        </Link>
        {isAuthenticated && (
          <Link
            href="/profile"
            className={`inline-flex min-h-[36px] items-center rounded-md px-3 text-xs font-medium transition ${
              isProfileActive
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Account
          </Link>
        )}
      </nav>
    </header>
  );
}
