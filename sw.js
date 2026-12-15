/* ConsumoCombustível — service worker (offline na estrada)
   Cache-first dos arquivos do site; ao publicar uma versão nova,
   aumente o número da versão do cache para forçar a atualização. */
'use strict';

const CACHE = 'consumocombustivel-v6';
const FILES = [
  './',
  './index.html',
  './style.css?v=6',
  './script.js?v=6',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  event.respondWith(
    caches.match(request, { ignoreSearch: false }).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok && new URL(request.url).origin === self.location.origin) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached || (request.mode === 'navigate'
          ? caches.match('./index.html')
          : undefined));
      // Cache primeiro (rápido e offline), rede atualiza em segundo plano.
      return cached || network;
    })
  );
});
