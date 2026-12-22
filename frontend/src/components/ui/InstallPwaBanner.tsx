'use client';

import { useEffect, useState } from 'react';
import { BrandMark } from './Icons';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function InstallPwaBanner() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  if (!deferredPrompt || dismissed) {
    return null;
  }

  const handleInstall = async () => {
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } finally {
      setDeferredPrompt(null);
    }
  };

  return (
    <div className="fixed bottom-4 left-4 right-4 z-40 mx-auto max-w-md rounded-xl border border-emerald-500/35 bg-[#0c1526]/95 p-3.5 shadow-2xl backdrop-blur-md">
      <div className="flex items-center gap-3">
        <BrandMark className="h-9 w-9" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-white">Install Krikbuzz Live</p>
          <p className="text-xs text-slate-400">
            Quick launch from your home screen.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleInstall()}
          className="kb-btn-primary shrink-0 px-3 py-1.5 text-xs"
        >
          Install
        </button>
        <button
          type="button"
          aria-label="Dismiss install prompt"
          onClick={() => setDismissed(true)}
          className="rounded px-1.5 py-1 text-xs text-slate-400 hover:text-white"
        >
          ×
        </button>
      </div>
    </div>
  );
}
