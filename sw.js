// Offline support: cache the app shell so lessons open without a connection.
// Running code still needs the internet (it compiles on the Rust Playground).
const CACHE = 'rgu-v16';
const SHELL = [
  './', './index.html', './css/styles.css', './manifest.webmanifest', './assets/icon.svg',
  './js/app.js', './js/account.js', './js/firebase-config.js', './js/lesson.js', './js/clip.js', './js/editor.js', './js/runner.js', './js/runner-core.js', './js/planner.js',
  './js/srs.js', './js/store.js', './js/md.js', './js/viz.js', './js/fx.js', './js/ui.js',
  './js/content/index.js', './js/content/curriculum.js', './js/content/practice.js', './js/gym.js', './js/content/sources.js',
];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin === location.origin) {
    // Network first so updates show up; fall back to cache offline.
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
  } else if (url.hostname === 'cdnjs.cloudflare.com' || url.hostname.endsWith('gstatic.com') || url.hostname === 'fonts.googleapis.com') {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })));
  }
});
