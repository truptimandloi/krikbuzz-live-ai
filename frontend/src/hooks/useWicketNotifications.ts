'use client';

import { useCallback, useEffect, useState } from 'react';

export function useWicketNotifications() {
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setSupported(true);
      setPermission(Notification.permission);
    }
  }, []);

  const toggle = useCallback(async () => {
    if (!supported) return;

    if (enabled) {
      setEnabled(false);
      return;
    }

    if (Notification.permission === 'granted') {
      setPermission('granted');
      setEnabled(true);
      return;
    }

    if (Notification.permission !== 'denied') {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === 'granted') {
        setEnabled(true);
      }
    }
  }, [supported, enabled]);

  const notifyWicket = useCallback(
    (title: string, body: string) => {
      if (!supported || !enabled || Notification.permission !== 'granted') {
        return;
      }
      try {
        new Notification(title, {
          body,
          icon: '/icon.svg',
          tag: `krikbuzz-wicket-${Date.now()}`,
        });
      } catch {
        // Ignore browser notification restrictions
      }
    },
    [supported, enabled]
  );

  return {
    supported,
    enabled,
    permission,
    toggle,
    notifyWicket,
  };
}
