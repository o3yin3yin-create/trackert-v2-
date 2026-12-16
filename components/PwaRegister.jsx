"use client";

import { useEffect } from 'react';
import { ensurePushServiceWorker } from '@/lib/pushClient';

// Send every same-origin build asset this session loaded (incl. lazy chunks) to the SW so the next offline launch has them.
function syncOfflineAssets() {
  try {
    const sw = navigator.serviceWorker?.controller;
    if (!sw) return;
    const urls = performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .filter((u) => u.startsWith(location.origin) && /\/(_next\/static|fonts|avatars)\//.test(u));
    if (urls.length) sw.postMessage({ type: 'CACHE_URLS', urls: [...new Set(urls)] });
  } catch (_) {}
}

export default function PwaRegister() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.__TAURI_INTERNALS__) return;
    ensurePushServiceWorker().catch(() => {});

    const t1 = setTimeout(syncOfflineAssets, 4000);
    const t2 = setTimeout(syncOfflineAssets, 20000);
    const onHide = () => { if (document.visibilityState === 'hidden') syncOfflineAssets(); };
    navigator.serviceWorker?.addEventListener?.('controllerchange', syncOfflineAssets);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      navigator.serviceWorker?.removeEventListener?.('controllerchange', syncOfflineAssets);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);

  return null;
}
