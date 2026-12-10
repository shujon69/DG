/* Dream Goal — Service Worker (offline app shell; Google Sheet stays live) */
const VERSION = 'dream-goal-v15';
const RMD_CACHE = 'dg-rmd', RMD_KEY = './__rmd.json';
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
      .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== RMD_CACHE).map(k => caches.delete(k))))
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

/* ===== মাসিক কিস্তির রিমাইন্ডার (Android-এ ইনস্টল করা অ্যাপে ব্যাকগ্রাউন্ডে) ===== */
const MN = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const label = d => MN[d.getMonth()] + "'" + String(d.getFullYear()).slice(-2);
const dayKey = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
async function rmdGet() {
  try { const r = await (await caches.open(RMD_CACHE)).match(RMD_KEY); return r ? await r.json() : null; } catch (_) { return null; }
}
async function rmdPut(o) {
  await (await caches.open(RMD_CACHE)).put(RMD_KEY, new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } }));
}
async function remind() {
  const s = await rmdGet();
  if (!s || !s.me || s.me === 'none' || !s.notif) return;
  const now = new Date(), L = label(now), D = dayKey(now);
  if (!Array.isArray(s.months) || !s.months.length) return;
  s.yes = Array.isArray(s.yes) ? s.yes : [];
  // নতুন মাস শুরু হলে (অ্যাপ এখনো খোলা হয়নি) চলতি মাসও বকেয়ার তালিকায় যোগ হয়
  const due = Array.isArray(s.dueList) ? s.dueList.slice() : [];
  if (s.months.includes(L) && !due.includes(L) && s.month !== L) due.push(L);
  const open = due.filter(x => !s.yes.includes(x));
  if (!open.length || s.notifDay === D || (s.answer === 'no' && s.ansDay === D)) return;
  const T = open[0];
  s.notifDay = D; s.target = T; await rmdPut(s);
  await self.registration.showNotification('Dream Goal — ' + T + ' মাসের কিস্তি বকেয়া', {
    body: (s.name ? s.name + ', ' : '') + T + ' মাসের কিস্তি জমা দিয়েছেন?' + (open.length > 1 ? ' (মোট ' + open.length + ' মাস বকেয়া)' : ''),
    icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'dg-reminder', renotify: true,
    actions: [{ action: 'yes', title: '✅ হ্যাঁ, দিয়েছি' }, { action: 'no', title: '❌ না' }],
    data: { month: T }
  });
}
self.addEventListener('periodicsync', e => { if (e.tag === 'dg-reminder') e.waitUntil(remind()); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    if (e.action === 'yes' || e.action === 'no') {
      const s = (await rmdGet()) || {};
      const T = e.notification.data && e.notification.data.month;
      s.yes = Array.isArray(s.yes) ? s.yes : [];
      if (e.action === 'yes') { if (T && !s.yes.includes(T)) s.yes.push(T); s.answer = null; s.ansDay = ''; }
      else { s.answer = 'no'; s.ansDay = dayKey(new Date()); }
      await rmdPut(s);
      (await self.clients.matchAll({ type: 'window' })).forEach(c => c.postMessage('rmd-updated'));
      return;
    }
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (all.length) { all[0].postMessage('rmd-updated'); return all[0].focus(); }
    return self.clients.openWindow('./?tab=credit');
  })());
});
