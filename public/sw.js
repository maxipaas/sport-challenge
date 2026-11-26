// App-Shell offline verfügbar machen. Erst Netz, bei Fehler Cache –
// so kommen Updates sofort an und die App startet trotzdem ohne Internet.
const CACHE = 'challenge-v6';
const SHELL = [
  './', 'index.html', 'style.css', 'app.js', 'points.js', 'store.js', 'config.js',
  'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png',
  'img/raccoon-run.png', 'img/raccoon-gym.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  const cacheable = e.request.method === 'GET'
    && (url.origin === location.origin || url.hostname === 'www.gstatic.com');
  if (!cacheable) return; // Firestore-Verkehr nicht anfassen

  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
