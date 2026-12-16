/* bokra FCM + PWA worker — keep at site root scope */
try {
  importScripts('https://www.gstatic.com/firebasejs/12.13.0/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/12.13.0/firebase-messaging-compat.js');

  if (typeof firebase !== 'undefined' && firebase.initializeApp) {
    firebase.initializeApp({
      apiKey: 'AIzaSyBjfeyhQy8EN507J7NKz11PI-HOuBPAUL4',
      authDomain: 'tracker-v2-310.firebaseapp.com',
      projectId: 'tracker-v2-310',
      storageBucket: 'tracker-v2-310.firebasestorage.app',
      messagingSenderId: '114149572420',
      appId: '1:114149572420:web:b760bd11bd3d3132a76111',
    });

    try {
      const messaging = firebase.messaging();
      messaging.onBackgroundMessage((payload) => {
        if (payload && payload.notification) return;
        const data = (payload && payload.data) || {};
        const title = data.title || 'bokra';
        return self.registration.showNotification(title, {
          body: data.body || '',
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          tag: data.tag || 'bokra',
          data: { url: data.url || '/' },
          vibrate: [100, 50, 100],
        });
      });
    } catch (_) {}
  }
} catch (e) {
  // Fallback to native push event listener below
}

const CACHE_NAME = 'bokra-cache-v13';
const SHELL_KEY = '/';
const IS_DEV = ['localhost', '127.0.0.1'].includes(self.location.hostname);
const NAV_TIMEOUT_MS = 3000;
const PRECACHE_ASSETS = [
  '/',
  '/manifest.json',
  '/favicon.ico',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/logo.png',
  '/logo-transparent.png',
];

// Pull every /_next/static asset referenced by the HTML shell into cache so a cold offline launch can boot.
async function cacheShellAssets(html) {
  if (!html) return;
  const urls = new Set();
  const re = /\/_next\/static\/[^"'\s)\\]+/g;
  let m;
  while ((m = re.exec(html))) urls.add(m[0]);
  await cacheUrls([...urls]);
}

async function cacheUrls(urls) {
  if (!urls || !urls.length) return;
  const cache = await caches.open(CACHE_NAME);
  await Promise.all(urls.map(async (u) => {
    try {
      const url = new URL(u, self.location.origin);
      if (url.origin !== self.location.origin) return;
      if (!url.pathname.startsWith('/_next/static/') && !url.pathname.startsWith('/fonts/') && !url.pathname.startsWith('/avatars/')) return;
      if (await cache.match(url.href)) return;
      const res = await fetch(url.href, { credentials: 'same-origin' });
      if (res && res.status === 200) await cache.put(url.href, res);
    } catch (_) {}
  }));
}

// Precache every build chunk (incl. lazy modals) listed at build time, and prune chunks from older deploys.
let lastBuildSync = 0;
async function syncBuildAssets(force) {
  if (!force && Date.now() - lastBuildSync < 10 * 60 * 1000) return;
  lastBuildSync = Date.now();
  try {
    const res = await fetch('/offline-assets.json', { cache: 'no-store' });
    if (!res.ok) return;
    const { assets } = await res.json();
    if (!Array.isArray(assets) || !assets.length) return;
    await cacheUrls(assets);
    const keep = new Set(assets.map((a) => new URL(a, self.location.origin).href));
    const cache = await caches.open(CACHE_NAME);
    for (const req of await cache.keys()) {
      const u = new URL(req.url);
      if (u.pathname.startsWith('/_next/static/') && /\.(js|css|woff2?)$/.test(u.pathname) && !keep.has(u.href)) {
        await cache.delete(req);
      }
    }
  } catch (_) {}
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(PRECACHE_ASSETS).catch(() => {});
    const shell = await cache.match(SHELL_KEY);
    if (shell) await cacheShellAssets(await shell.clone().text()).catch(() => {});
    await syncBuildAssets(true);
  })());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME && key !== 'bokra-ambient-v1').map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') self.skipWaiting();
  if (data.type === 'CACHE_URLS' && Array.isArray(data.urls)) event.waitUntil(cacheUrls(data.urls.slice(0, 400)));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (!url.protocol.startsWith('http')) return;
  // Only handle same-origin; let third-party (Google, Spotify, maps) go straight to network.
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/__clerk') ||
    url.pathname.startsWith('/sign-in') ||
    url.pathname.startsWith('/sign-up') ||
    url.searchParams.has('_rsc') ||
    request.headers.get('RSC') === '1'
  ) {
    return;
  }

  if (url.pathname.startsWith('/sounds/')) {
    const rangeHeader = request.headers.get('range');
    event.respondWith(
      (async () => {
        const audioCache = await caches.open('bokra-ambient-v1');
        let cachedResponse = await audioCache.match(url.pathname);

        if (!cachedResponse && typeof indexedDB !== 'undefined') {
          try {
            const blob = await new Promise((resolve) => {
              const req = indexedDB.open('bokra_offline_audio', 1);
              req.onupgradeneeded = () => {
                if (!req.result.objectStoreNames.contains('tracks')) {
                  req.result.createObjectStore('tracks', { keyPath: 'id' });
                }
              };
              req.onsuccess = () => {
                try {
                  const tx = req.result.transaction('tracks', 'readonly');
                  const getReq = tx.objectStore('tracks').get(url.pathname);
                  getReq.onsuccess = () => resolve(getReq.result?.blob || null);
                  getReq.onerror = () => resolve(null);
                } catch {
                  resolve(null);
                }
              };
              req.onerror = () => resolve(null);
            });
            if (blob) {
              cachedResponse = new Response(blob, {
                status: 200,
                headers: {
                  'Content-Type': blob.type || (url.pathname.endsWith('.m4a') ? 'audio/mp4' : 'audio/mpeg'),
                },
              });
            }
          } catch (_) {}
        }

        if (cachedResponse) {
          if (rangeHeader) {
            const buf = await cachedResponse.arrayBuffer();
            const total = buf.byteLength;
            const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
            const start = match ? Number(match[1]) : 0;
            const end = match && match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
            const slice = buf.slice(start, end + 1);
            return new Response(slice, {
              status: 206,
              statusText: 'Partial Content',
              headers: {
                'Content-Range': `bytes ${start}-${end}/${total}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': String(slice.byteLength),
                'Content-Type': cachedResponse.headers.get('Content-Type') || (url.pathname.endsWith('.m4a') ? 'audio/mp4' : 'audio/mpeg'),
              },
            });
          }
          return cachedResponse;
        }

        if (rangeHeader) {
          return fetch(request);
        }

        try {
          const networkResponse = await fetch(request);
          if (networkResponse && networkResponse.status === 200) {
            audioCache.put(url.pathname, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          return new Response('', { status: 404, statusText: 'Offline Audio' });
        }
      })()
    );
    return;
  }

  // Content-hashed build assets: cache-first in production (instant + offline), network-first in dev.
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      (async () => {
        if (!IS_DEV) {
          const hit = await caches.match(request);
          if (hit) return hit;
        }
        try {
          const networkResponse = await fetch(request);
          if (networkResponse && networkResponse.status === 200) {
            const cc = networkResponse.headers.get('cache-control') || '';
            if (!IS_DEV || cc.includes('immutable')) {
              const clone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            }
            return networkResponse;
          }
          const cached = await caches.match(request);
          return cached || networkResponse;
        } catch (e) {
          const cached = await caches.match(request);
          if (cached) return cached;
          return new Response('', { status: 408, statusText: 'Offline Chunk' });
        }
      })()
    );
    return;
  }

  // App navigations: race network vs 3s timeout, fall back to cached shell (handles offline, flaky wifi, Render cold start).
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedShell = (await cache.match(request, { ignoreSearch: true })) || (await cache.match(SHELL_KEY));
        const network = fetch(request).then((res) => {
          if (res && res.status === 200 && url.pathname === '/') {
            cache.put(SHELL_KEY, res.clone());
            res.clone().text().then(cacheShellAssets).catch(() => {});
            syncBuildAssets(false);
          } else if (res && res.status === 200) {
            cache.put(url.pathname, res.clone());
          }
          return res;
        });
        if (!cachedShell) {
          try { return await network; } catch (_) {
            return new Response('<!doctype html><meta name="viewport" content="width=device-width"><body style="background:#000;color:#fff;font-family:system-ui;display:grid;place-items:center;height:100vh;margin:0"><p>You are offline. Connect once to install bokra for offline use.</p></body>', { status: 503, headers: { 'Content-Type': 'text/html' } });
          }
        }
        event.waitUntil(network.catch(() => {}));
        const timeout = new Promise((resolve) => setTimeout(() => resolve(null), NAV_TIMEOUT_MS));
        try {
          const res = await Promise.race([network, timeout]);
          if (res && res.status === 200) return res;
        } catch (_) {}
        return cachedShell;
      })()
    );
    return;
  }

  // Other same-origin assets (icons, fonts, avatars, json): stale-while-revalidate.
  event.respondWith(
    (async () => {
      const cached = await caches.match(request);
      const network = fetch(request).then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return res;
      });
      if (cached) {
        event.waitUntil(network.catch(() => {}));
        return cached;
      }
      try { return await network; } catch (_) { return new Response('', { status: 408 }); }
    })()
  );
});

self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch (_) {
    payload = { data: { title: 'bokra', body: event.data.text() } };
  }
  // If FCM compat SDK is loaded and payload has `notification`, FCM already displays it — avoid duplicate!
  if (payload.notification && typeof firebase !== 'undefined') return;
  const notif = payload.notification || {};
  const data = payload.data || payload;
  const title = notif.title || data.title || 'bokra';
  const body = notif.body || data.body || '';
  const url = (data && data.url) || '/';
  const tag = (data && data.tag) || (notif && notif.tag) || 'bokra';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag,
      data: { url },
      vibrate: [150, 75, 150],
      renotify: true,
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          const focusPromise = client.focus();
          if (targetUrl && targetUrl !== '/' && 'navigate' in client) {
            try { client.navigate(targetUrl); } catch (_) {}
          }
          return focusPromise;
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
