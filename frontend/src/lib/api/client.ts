import { publicEnv } from '@/lib/env';
import type { ApiErrorResponse, HealthResponse } from '@/types/api';

export class ApiClientError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
  }
}

export interface RequestOptions extends RequestInit {
  token?: string | null;
  skipAuthCallback?: boolean;
}

type UnauthorizedListener = () => void;

const unauthorizedListeners = new Set<UnauthorizedListener>();

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function notifyUnauthorized(): void {
  for (const listener of unauthorizedListeners) {
    listener();
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { token, skipAuthCallback = false, headers, body, ...rest } = options;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${publicEnv.apiUrl}${normalizedPath}`;

  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...(body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(headers as Record<string, string> | undefined),
  };

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      body,
      headers: requestHeaders,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiClientError(
      'Unable to reach the Krikbuzz Live server. Please ensure the backend is running.',
      0
    );
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const data = (await response.json()) as Partial<ApiErrorResponse>;
      if (typeof data.error === 'string' && data.error.trim().length > 0) {
        message = data.error;
      }
    } catch {
      // Keep status-based fallback message
    }

    if (response.status === 401 && token && !skipAuthCallback) {
      notifyUnauthorized();
    }

    throw new ApiClientError(message, response.status);
  }

  return (await response.json()) as T;
}

export function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/api/health', {
    cache: 'no-store',
    signal,
  });
}
