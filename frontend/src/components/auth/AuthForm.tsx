'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import {
  AlertIcon,
  BrandMark,
  EyeIcon,
  EyeOffIcon,
} from '@/components/ui/Icons';
import { useAuth } from '@/context/AuthContext';

interface AuthFormProps {
  mode: 'login' | 'signup';
}

function getSafeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/match/demo';
  }
  return raw;
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, signup, authNotice, clearAuthNotice } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isSignup = mode === 'signup';
  const nextPath = getSafeNextPath(searchParams.get('next'));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setError(null);
    clearAuthNotice();

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    if (isSignup && trimmedName.length < 2) {
      setError('Name must be at least 2 characters long.');
      return;
    }

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (!password) {
      setError('Password is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isSignup) {
        await signup({ name: trimmedName, email: trimmedEmail, password });
      } else {
        await login({ email: trimmedEmail, password });
      }
      router.push(nextPath);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : `Unable to ${isSignup ? 'create account' : 'sign in'}.`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="mx-auto flex min-h-[calc(100vh-9rem)] max-w-md flex-col justify-center px-4 py-12">
      <div className="kb-card overflow-hidden">
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-emerald-500/80 via-emerald-300/50 to-transparent"
        />

        <div className="p-6 sm:p-8">
          <div className="mb-6 text-center">
            <div className="inline-flex justify-center">
              <BrandMark className="h-11 w-11" />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-white">
              {isSignup ? 'Create your account' : 'Welcome back'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              {isSignup
                ? 'Join Krikbuzz Live to predict overs, chat live, and ask the match.'
                : 'Sign in to continue to the live match centre.'}
            </p>
          </div>

          {authNotice && (
            <div
              role="status"
              className="mb-4 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200"
            >
              {authNotice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
            >
              <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {isSignup && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-300"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="Enter your display name"
                  className="kb-input min-h-[42px] px-3.5 py-2.5 text-sm"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-300"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isSubmitting}
                placeholder="fan@example.com"
                className="kb-input min-h-[42px] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-300"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isSubmitting}
                  placeholder={isSignup ? 'Create a strong password' : 'Enter your password'}
                  className="kb-input min-h-[42px] py-2.5 pl-3.5 pr-10 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition hover:text-slate-200"
                >
                  {showPassword ? (
                    <EyeOffIcon className="h-4 w-4" />
                  ) : (
                    <EyeIcon className="h-4 w-4" />
                  )}
                </button>
              </div>
              {isSignup && (
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Min 8 characters with uppercase, lowercase, number, and symbol.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="kb-btn-primary min-h-[44px] w-full px-4 py-2.5 text-sm"
            >
              {isSubmitting
                ? isSignup
                  ? 'Creating account...'
                  : 'Signing in...'
                : isSignup
                  ? 'Create Account'
                  : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-400 sm:text-sm">
            {isSignup ? 'Already have an account? ' : "Don't have an account? "}
            <Link
              href={
                isSignup
                  ? `/login${searchParams.get('next') ? `?next=${encodeURIComponent(nextPath)}` : ''}`
                  : `/signup${searchParams.get('next') ? `?next=${encodeURIComponent(nextPath)}` : ''}`
              }
              className="font-semibold text-emerald-400 hover:text-emerald-300"
            >
              {isSignup ? 'Log in' : 'Sign up'}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
