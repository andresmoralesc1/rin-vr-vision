'use client';

import { useEffect, useState } from 'react';

export function PWAShell() {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    if ('serviceWorker' in navigator && (window.isSecureContext || window.location.hostname === 'localhost')) {
      if (process.env.NODE_ENV === 'production') {
        navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
          // Ignore registration errors in restricted preview sandboxes.
        });
      } else {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())))
          .catch(() => {});
        if ('caches' in window) {
          caches
            .keys()
            .then((keys) =>
              Promise.all(keys.filter((k) => k.startsWith('rin-vr-')).map((k) => caches.delete(k))),
            )
            .catch(() => {});
        }
      }
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pb-safe fixed inset-x-4 bottom-3 z-50 mx-auto flex max-w-sm items-center justify-center gap-2 rounded-xl border border-amber-400/30 bg-bg-surface/95 px-4 py-2.5 text-xs font-medium text-amber-200 shadow-xl backdrop-blur"
    >
      <span>Sin conexión — usando datos guardados en caché.</span>
    </div>
  );
}
