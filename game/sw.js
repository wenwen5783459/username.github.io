// Service Worker for PWA
const CACHE_NAME = 'streamer-game-v1';
const urlsToCache = [
  './cloud-viewer.html',
  './cloud-viewer.js',
  './firebase-config.js',
  './manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(urlsToCache);
      })
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // 如果有緩存，返回緩存，否則從網路獲取
        if (response) {
          return response;
        }
        return fetch(event.request);
      }
    )
  );
});