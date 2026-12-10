/* Dream Goal — Service Worker (offline app shell; Google Sheet stays live) */
const VERSION = 'dream-goal-v12';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon.svg',
  './member/1%20Rasel.png',
  './member/2%20Moshiur.png',
  './member/3%20Sanowar.png',
  './member/4%20Jakir.png',
  './member/5%20Shariful.png',
  './member/6%20Mokhlesur.png',
  './member/7%20Mydul.png',
  './member/8%20Samiul.png',
  './member/9%20Rokon.png',
  './member/10%20FORHAD.png',
  './member/11%20SUJAN.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => Promise.all(SHELL.map(u =>
        cache.add(new Request(u, { cache: 'reload' })).catch(() => null)
      )))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/tools/')) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(VERSION);
        if (fresh.ok) cache.put('./index.html', fresh.clone());
        return fresh;
      } catch (_) {
        const cache = await caches.open(VERSION);
        return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req);
    const network = fetch(req).then(res => {
      if (res && res.status === 200 && res.type === 'basic') cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (hit) return hit;
    const fresh = await network;
    if (fresh) return fresh;
    if (url.pathname.endsWith('/icons/icon-192.png')) {
      const svg = await cache.match('./icons/icon.svg');
      if (svg) return svg;
    }
    return Response.error();
  })());
});
