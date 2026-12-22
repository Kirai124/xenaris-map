// Macht den Übersetzer offline nutzbar: zeigt die gespeicherte Seite und holt im Hintergrund die neueste.
const C = 'elfisch-v1', FILES = ['./', 'manifest.webmanifest', 'icons/192.png', 'icons/512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const net = caches.open(C).then(c => fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }));
  e.waitUntil(net.catch(() => {}));
  e.respondWith(caches.open(C).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || net));
});
