const CACHE = 'sandhya-v27';
const ASSETS = ['./', 'index.html', 'app.js', 'i18n.js', 'sun.js', 'schedule.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'icons/icon-maskable-512.png', 'icons/badge-96.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Network first (so updates arrive), falling back to cache when offline.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).pathname.includes('/api/')) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok || res.type === 'opaque') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});

// Reminders pushed from the server (30, 15 and 0 minutes before uttama kāla).
self.addEventListener('push', (e) => {
  let d = { title: 'Sandhyāvandanam', body: '' };
  try { if (e.data) d = e.data.json(); } catch { if (e.data) d.body = e.data.text(); }
  e.waitUntil(self.registration.showNotification(d.title, {
    // Android draws the badge in the status bar from its alpha channel only, so it is a white silhouette.
    body: d.body, tag: d.tag, renotify: true, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png',
    data: { group: d.group, minutes: d.minutes },
  }).then(() => tidy(d.group)));
});

// Keep one reminder per sandhyā on screen: the latest (fewest minutes to go).
// If a delayed earlier reminder turns up after a later one, it is cleared too.
async function tidy(group) {
  if (!group || !self.registration.getNotifications) return;
  try {
    const same = (await self.registration.getNotifications())
      .filter((n) => n.data && n.data.group === group && typeof n.data.minutes === 'number');
    if (same.length < 2) return;
    const keep = Math.min(...same.map((n) => n.data.minutes));
    for (const n of same) if (n.data.minutes > keep) n.close();
  } catch { /* older browsers: leave them */ }
}

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((cs) =>
    cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});
