// Offline support: keeps a copy of the app so it opens without a connection.
const CACHE = 'practice-room-v57';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest', 'fonts/josefin-700.woff2', 'img/piano.webp', 'img/piano-s.webp', 'img/guitar.webp', 'img/guitar-s.webp', 'img/bass.webp', 'img/bass-s.webp',
  'js/app.js', 'js/glyphs.js', 'js/audio.js', 'js/chords.js', 'js/draw.js', 'js/listen.js', 'js/metronome.js',
  'js/piano.js', 'js/pitch.js', 'js/practice.js', 'js/store.js', 'js/theory.js', 'js/tuner.js',
  'js/ui.js', 'js/fit.js', 'js/wood.js', 'js/necks.js', 'js/music.js', 'js/syllabus.js', 'js/bank.js', 'js/grades.js', 'js/reading.js', 'js/aural.js', 'js/seqcheck.js', 'js/neck.js', 'js/tuning.js', 'js/settings.js', 'js/notation.js', 'js/sight.js', 'js/backing.js', 'js/rec.js', 'js/pieces.js', 'js/links.js', 'js/side.js', 'js/shapes.js', 'js/plan.js', 'js/rockplan.js', 'js/repertoire.js', 'js/why.js', 'js/remind.js', 'js/master.js', 'js/guide.js', 'js/sync.js', 'shared/link.js', 'shared/update.js', 'js/mock.js', 'js/slowdown.js', 'js/theoryq.js', 'js/fretgame.js', 'js/report.js', 'js/theoryhome.js', 'js/theorylessons.js', 'js/theorywrite.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable.png', 'icons/apple-touch-icon.png', 'icons/apple-touch-icon-dark.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

// Only this app's own old copies: the owner's other apps keep theirs at the same web address.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('practice-room-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// The app's own files come from the saved copy, so that a version is always whole; a new one is saved in full and then
// offered with the "Update ready" button (shared/update.js). Anything else (the web fonts) tries the network first.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.hostname === 'api.github.com') return; // never keep GitHub answers
  const kept = () => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }));
  e.respondWith(
    (u.origin === location.origin ? kept() : Promise.resolve()).then(r => r || fetch(e.request).then(res => {
      if (res.ok || res.type === 'opaque') {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    }).catch(kept))
  );
});

// Morning reminder (js/remind.js).
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch { /* an empty message still gets the usual words */ }
  e.waitUntil(self.registration.showNotification(d.title || 'Da Capo', { body: d.body || 'Time for a little practice.', icon: 'icons/icon-192.png', tag: 'reminder' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(all => {
    const w = all.find(c => c.url.startsWith(self.registration.scope));
    return w ? w.focus() : self.clients.openWindow(self.registration.scope);
  }));
});
