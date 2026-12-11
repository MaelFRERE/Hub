'use strict';

const CACHE_PREFIX = 'mael-hub-public-';
const CACHE = CACHE_PREFIX + 'v1';
const HOME = '/';
const ASSETS = [
  '/hub.webmanifest',
  '/hub-touch-180.png',
  '/hub-app-192.png',
  '/hub-app-512.png',
  '/logo.svg',
  '/fonts/geist.woff2',
];
const PUBLIC_ASSETS = new Set(ASSETS);

const isHTML = response => response.ok &&
  !response.redirected &&
  /^text\/html(?:;|$)/i.test(response.headers.get('content-type') || '');

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const home = await fetch(HOME, { cache: 'reload', credentials: 'omit' });
    if (!isHTML(home)) throw new Error('Public Hub not available');
    await cache.addAll(ASSETS.map(path => new Request(path, { cache: 'reload', credentials: 'omit' })));
    await cache.put(HOME, home);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Routes avec paramètres, API, Garmin et projets externes : pas de mise en cache.
  if (url.origin !== self.location.origin || url.search) return;
  if (request.mode === 'navigate' && url.pathname === HOME) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request, { cache: 'no-cache', credentials: 'omit' });
        if (isHTML(response)) {
          try { await cache.put(HOME, response.clone()); } catch (_) {}
          return response;
        }
        if (response.status < 500) return response;
        return await cache.match(HOME) || response;
      } catch (_) {
        return await cache.match(HOME) || Response.error();
      }
    })());
  } else if (PUBLIC_ASSETS.has(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return await cache.match(url.pathname) || fetch(request);
    })());
  }
});
