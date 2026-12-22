'use client';

import { useEffect, useState } from 'react';
import { fetchHealth } from '@/lib/api';

type ConnectionState =
  | { kind: 'loading' }
  | { kind: 'healthy' }
  | { kind: 'error' };

export function BackendStatus() {
  const [state, setState] = useState<ConnectionState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();

    fetchHealth(controller.signal)
      .then(() => {
        setState({ kind: 'healthy' });
      })
      .catch(() => {
        if (controller.signal.aborted) {
          return;
        }
        setState({ kind: 'error' });
      });

    return () => {
      controller.abort();
    };
  }, []);

  if (state.kind === 'loading') {
    return (
      <span className="inline-flex items-center gap-2 rounded-md border border-[#1e2c45] bg-[#0c1220] px-2.5 py-1.5 text-xs font-medium text-slate-400">
        <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
        Checking API
      </span>
    );
  }

  if (state.kind === 'healthy') {
    return (
      <span className="inline-flex items-center gap-2 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300">
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        API Online
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-200">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-rose-400" />
      API Offline
    </span>
  );
}
