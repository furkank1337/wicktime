/* Wicktime service worker: installable app + offline start. Build id is replaced in CI on every deploy. */
const CACHE = 'wicktime-__BUILD__';
const CORE = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];
// Hashed bundles and images never change under the same URL, so they can be served from the cache.
const IMMUTABLE = ['/_expo/', '/assets/', '/icons/'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // calendar updates etc. go straight to the network

  if (req.mode === 'navigate') {
    // Network first so a new deploy shows up at once; the last copy keeps the app starting offline.
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(req)) || (await caches.match('/'))),
    );
    return;
  }

  if (!IMMUTABLE.some((p) => url.pathname.startsWith(p))) return; // sounds: let the browser stream them
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});

// Tapping an alarm notification brings Wicktime to the front (or opens it).
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const w of wins) if ('focus' in w) return w.focus();
      return self.clients.openWindow('/');
    })(),
  );
});
