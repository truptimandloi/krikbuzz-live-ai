import { apiRequest } from './client';
import type { AuthResponse, LoginPayload, MeResponse, SignupPayload } from '@/types/auth';

export function signup(payload: SignupPayload): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuthCallback: true,
  });
}

export function login(payload: LoginPayload): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuthCallback: true,
  });
}

export function getMe(token: string, signal?: AbortSignal): Promise<MeResponse> {
  return apiRequest<MeResponse>('/api/auth/me', {
    method: 'GET',
    token,
    cache: 'no-store',
    signal,
  });
}
