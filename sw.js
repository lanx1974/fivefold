// Offline support for the whole suite: the hub and every game.
// Pages are fetched fresh from the network first (so updates arrive on the next launch) and fall back to the
// saved copy when offline, when the server errors or when it's too slow. build.js sets VERSION from src/shared/suite.js; a new version clears the old cache.
const VERSION = 'fivefold-v110';
const PAGES = ['./', 'games/fivefold/', 'games/groups/', 'games/search/', 'games/logic/', 'games/path/', 'games/tasks/', 'games/guide/'];
const FILES = [...PAGES, 'games/fivefold/defs.json', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'fonts/inter-normal.woff2', 'fonts/newsreader-normal.woff2', 'fonts/newsreader-italic.woff2'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// one saved copy per page, whatever the query string, with "…/index.html" and "…/" treated alike
const pageKey = url => new URL(url.pathname.replace(/index\.html$/, ''), url.origin).href;
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;   // leaderboard and sign-in requests go straight to the network, never cached
  const page = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');
  if (page) {
    // The saved copy is used when the network fails, when the server answers with an error (GitHub Pages has bad days:
    // its 5xx page must never replace the app), or when no answer comes within 6 seconds. A late answer is still saved
    // for next time. With no saved copy, whatever the network gives is shown.
    const key = pageKey(url), saved = () => caches.match(key).then(hit => hit || caches.match(new URL('./', self.registration.scope).href));
    const net = fetch(req, { cache: 'no-store' }).then(res => {
      if (res.ok && !res.redirected) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(key, copy)); }
      return res;
    });
    e.respondWith(new Promise(done => {
      let sent = false; const give = r => { if (!sent && r) { sent = true; done(r); } };
      const slow = setTimeout(() => saved().then(give), 6000);
      net.then(res => res.status >= 500 ? saved().then(hit => give(hit || res)) : give(res))
        .catch(() => saved().then(hit => give(hit || Response.error())))
        .finally(() => clearTimeout(slow));
    }));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res.ok) {
      const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy));
    }
    return res;
  })));
});
// Reminders: show the message the server pushed; a tap opens Groups (or brings it to the front)
self.addEventListener('push', e => {
  let m = {}; try { m = e.data ? e.data.json() : {}; } catch {}
  e.waitUntil(self.registration.showNotification(m.title || 'Reminder', {
    body: m.body || '', tag: m.tag || 'reminder', icon: 'icon-192.png', badge: 'icon-192.png',
    data: { url: new URL(/^(nudge-|cheer-p-)/.test(String(m.tag || '')) ? './#puzzles' : m.url || 'games/tasks/', self.registration.scope).href } }));   // v104: a puzzle nudge opens the puzzles; v108: so does a cheer for a puzzle
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data?.url || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(c => c.url.startsWith(url)); if (w) return w.focus();
    return self.clients.openWindow(url);
  }));
});
