/* Workout Rotator: network-first HTML updates, offline fallback.
   Static assets remain cache-first. Does not touch workout data/storage. */
const VERSION = 'v33';
const CACHE = 'workout-rotator-' + VERSION;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];
const INDEX = new URL('index.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(FILES.map(async path => {
      try { await cache.add(new Request(path, {cache: 'reload'})); } catch (_) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('workout-rotator-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const isHtml = request.mode === 'navigate' || url.pathname === new URL(INDEX).pathname;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (isHtml) {
      try {
        // Bypass HTTP cache so each online launch checks the deployed HTML.
        const response = await fetch(new Request(request, {cache: 'no-store'}));
        if (response.ok) await cache.put(INDEX, response.clone());
        return response;
      } catch (_) {
        return (await cache.match(INDEX)) || Response.error();
      }
    }
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch (_) {
      return Response.error();
    }
  })());
});
