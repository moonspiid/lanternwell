// One version number for both the cache name and the module query strings.
// Keep it in sync with the ?v=NN URLs in index.html.
const VERSION = '1.0';
const CACHE = `lanternwell-v${VERSION}`;
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  `./src/main.js?v=${VERSION}`,
  `./src/world.js?v=${VERSION}`,
  `./src/render.js?v=${VERSION}`,
  `./src/audio.js?v=${VERSION}`,
  `./src/input.js?v=${VERSION}`,
  `./src/sprite.js?v=${VERSION}`,
  `./src/view.js?v=${VERSION}`,
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first everywhere, cache only as the offline fallback: a stale cache can
// never pin an old build on someone's phone.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    // no-cache: revalidate with the server, so GitHub Pages' 10 minute
    // max-age never hands back yesterday's build.
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
  );
});
