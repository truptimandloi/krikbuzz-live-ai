const DEFAULT_API_URL = 'http://localhost:5000';

export const publicEnv = {
  apiUrl: (process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL).replace(/\/+$/, ''),
} as const;
