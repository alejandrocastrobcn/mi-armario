// Service worker de Mi Armario: permite abrir la app sin conexión.
// - Páginas: red primero (para recibir actualizaciones) y, sin red, la copia guardada.
// - Archivos de la app y de la IA de quitar fondos: se guardan la primera vez y se reutilizan.
const VERSION = 'v1';
const APP = `mi-armario-app-${VERSION}`;
const IA = 'mi-armario-ia';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest'])).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('mi-armario-app-') && k !== APP).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Modelo de IA y motor (archivos inmutables, nombrados por su huella)
  if (url.hostname === 'staticimgly.com') {
    e.respondWith(cacheFirst(req, IA));
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(APP).then((c) => c.put('./index.html', copy));
        return res;
      }).catch(() => caches.match('./index.html').then((r) => r || caches.match('./'))),
    );
    return;
  }
  e.respondWith(cacheFirst(req, APP));
});

async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && (res.type === 'basic' || res.type === 'cors')) cache.put(req, res.clone());
  return res;
}
