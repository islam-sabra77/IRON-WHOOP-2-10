// IRON service worker: the app opens and works without a connection.
// App files are network-first (always fresh when online) with the cache as the offline fallback.
// API calls are never cached. Exercise thumbnails and fonts are cached as you view them.
const VERSION = 'iron-2027-01-02-1';
const SHELL = [
  './', 'index.html', 'css/app.css',
  'js/00-intro.js', 'js/00-native.js', 'js/01-data-exercises-plan-generator.js', 'js/02-questionnaire-periodization-whoop.js', 'js/03-home-train-share.js',
  'js/04-plan-travel-whoop-inbody.js', 'js/05-progress-builder-coaching.js', 'js/06-supplement-guide.js',
  'js/07-supps-habits-videos-sync.js', 'js/08-timer-helpers-display-actions.js', 'js/09-errors.js', 'js/10-goals-nutrition.js', 'js/11-more-exercises.js', 'js/11-push.js', 'js/12-injuries.js', 'js/13-search.js', 'js/14-feedback-privacy.js', 'js/15-charts.js', 'js/16-muscles-evidence.js', 'js/17-coach-share.js', 'js/18-first-week.js', 'js/19-arabic.js', 'js/20-home.js', 'js/21-activities.js', 'js/22-mobility.js', 'js/23-awards.js', 'js/24-nutrition.js', 'js/25-recovery.js', 'js/26-skills.js', 'js/27-why.js', 'js/28-coach.js', 'js/29-whoop-claude.js', 'js/30-ask.js', 'js/31-missed.js', 'js/32-intake.js', 'js/33-coach-mode.js', 'js/34-coaching.js', 'js/35-tour.js', 'js/36-account.js', 'js/37-install.js', 'js/38-layout.js', 'js/39-ai-usage.js', 'js/40-ai-permission.js', 'js/41-actual-time.js', 'js/42-focus.js', 'js/43-settings.js', 'js/44-coaching-page.js', 'js/45-plan-builder.js', 'js/46-coach-video.js', 'js/47-coach-history.js', 'js/48-live.js', 'js/48-tempo.js', 'js/49-health.js', 'js/50-coach-care.js', 'js/51-coach-care-builder.js', 'js/52-recovery.js', 'js/53-library.js', 'js/54-exercise-look.js', 'js/99-boot.js',
  'manifest.webmanifest', 'icon-512.png', 'apple-touch-icon.png', 'privacy.html', 'terms.html', 'privacy-ar.html', 'terms-ar.html', 'img/logo.svg', 'img/logo-white.svg', 'img/icon.svg', 'img/favicon-64.png', 'img/icon-192.png',
];
const EXTERNAL = ['i.ytimg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== 'iron-ext').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (url.pathname.startsWith('/api/')) return; // live data only
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
    return;
  }
  if (EXTERNAL.includes(url.hostname)) {
    e.respondWith(caches.open('iron-ext').then((c) => c.match(req).then((hit) => {
      // never hand the page an empty answer: a missing font or thumbnail is a normal network error
      const net = fetch(req).then((res) => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit || Response.error());
      return hit || net;
    })));
  }
});
// Push messages: rest-timer alerts and reminders sent by the server.
self.addEventListener('push', (e) => {
  let m = {}; try { m = e.data ? e.data.json() : {}; } catch { m = { title: 'IRON', body: e.data ? e.data.text() : '' }; }
  const ios = /iPhone|iPad|iPod/.test(self.navigator.userAgent);
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const open = cs.some((c) => c.visibilityState === 'visible' && c.focused);
    if (open && !ios) { cs.forEach((c) => c.postMessage({ type: 'push', m })); return; } // the app on screen already beeped
    return self.registration.showNotification(m.title || 'IRON', { body: m.body || '', tag: m.tag || 'iron', renotify: true, vibrate: [200, 100, 200, 100, 300], icon: 'icon-512.png', badge: 'icon-512.png', requireInteraction: false });
  }));
});
// Tapping a rest-timer notification brings the app back.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((cs) => (cs[0] ? cs[0].focus() : self.clients.openWindow('./'))));
});
