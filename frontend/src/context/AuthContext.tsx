'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { getMe, login as loginApi, signup as signupApi } from '@/lib/api/auth';
import { onUnauthorized } from '@/lib/api/client';
import type { LoginPayload, SignupPayload, User } from '@/types/auth';

const TOKEN_STORAGE_KEY = 'krikbuzz_live_token';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  authNotice: string | null;
  clearAuthNotice: () => void;
  login: (payload: LoginPayload) => Promise<User>;
  signup: (payload: SignupPayload) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(token: string | null): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const clearSession = useCallback((notice: string | null = null) => {
    writeStoredToken(null);
    setToken(null);
    setUser(null);
    if (notice) {
      setAuthNotice(notice);
    }
  }, []);

  useEffect(() => {
    const stored = readStoredToken();
    if (!stored) {
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    setToken(stored);

    getMe(stored, controller.signal)
      .then(({ user: currentUser }) => {
        setUser(currentUser);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        // Only clear session on rejected credentials; keep user unaware if backend is temporarily offline
        if (
          typeof error === 'object' &&
          error !== null &&
          'status' in error &&
          (error as { status: number }).status === 401
        ) {
          clearSession('Your session expired. Please sign in again.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [clearSession]);

  useEffect(() => {
    return onUnauthorized(() => {
      clearSession('Your session expired. Please sign in again.');
    });
  }, [clearSession]);

  const login = useCallback(async (payload: LoginPayload): Promise<User> => {
    const result = await loginApi(payload);
    writeStoredToken(result.token);
    setToken(result.token);
    setUser(result.user);
    setAuthNotice(null);
    return result.user;
  }, []);

  const signup = useCallback(async (payload: SignupPayload): Promise<User> => {
    const result = await signupApi(payload);
    writeStoredToken(result.token);
    setToken(result.token);
    setUser(result.user);
    setAuthNotice(null);
    return result.user;
  }, []);

  const logout = useCallback(() => {
    clearSession(null);
  }, [clearSession]);

  const clearAuthNotice = useCallback(() => {
    setAuthNotice(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isLoading,
      isAuthenticated: Boolean(user && token),
      authNotice,
      clearAuthNotice,
      login,
      signup,
      logout,
    }),
    [user, token, isLoading, authNotice, clearAuthNotice, login, signup, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
