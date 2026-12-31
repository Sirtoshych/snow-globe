// Сеть в приоритете, кэш — для офлайна: обновления видны сразу, версию кэша поднимать не нужно.
// ponytail: список ведётся вручную; перейти на генерацию (Workbox), когда ассетов станет много.
const CACHE = 'game';
const CORE = [
  './',
  'style.css',
  'main.js',
  'snow.js',
  'scene.js',
  'vendor/three.js',
  'gift.png',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/192.png',
  'icons/512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  e.respondWith(networkFirst(e));
});

async function networkFirst(e) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(e.request);
    // Только 200: частичные ответы (206, аудио/видео) Cache API не принимает.
    if (res.status === 200) e.waitUntil(cache.put(e.request, res.clone()));
    return res;
  } catch (err) {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}
