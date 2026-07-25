const CACHE = 'homa-v2';
const STATIC = [
  'manifest.webmanifest',
  'icon-192.png', 'icon-512.png',
  'icon-192-maskable.png', 'icon-512-maskable.png',
  'apple-touch-icon.png', 'favicon-32.png', 'favicon-16.png',
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(STATIC).catch(() => {})));
});

self.addEventListener('activate', e => {
  e.waitUntil(Promise.all([
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))),
    self.clients.claim(),
  ]));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  const isStatic = STATIC.some(s => url.pathname.endsWith(s));
  if (isStatic) {
    // cache-first for immutable assets
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy).catch(() => {}));
      return res;
    })));
    return;
  }
  // network-first with cache fallback; offline navigations fall back to the app shell
  e.respondWith(fetch(e.request).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy).catch(() => {}));
    return res;
  }).catch(() => caches.match(e.request).then(r => r || (e.request.mode === 'navigate' ? caches.match(self.registration.scope) : undefined))));
});
