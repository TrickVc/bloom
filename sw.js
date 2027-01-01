// Keeps the app opening without internet: everything is saved on first visit, then network first with the saved copy as fallback.
const FILES = ['./', 'index.html', 'style.css', 'scene.js', 'more.js', 'sync.js', 'app.js', 'lock.js', 'manifest.webmanifest', 'data.enc', 'data.js', 'gcal.js', 'assets/icons/icon-180.png', 'assets/icons/icon-192.png'];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open('bloom').then(c => Promise.allSettled(FILES.map(f => c.add(f))))); // files this copy does not have are skipped
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open('bloom').then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
