// Offline-first service worker: precache the whole app, serve cache-first, refresh in background.
const VERSION = 'cwb-v1.15.0';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/app.js',
  './js/analysis.js',
  './js/boards.js',
  './js/boardView.js',
  './js/doc.js',
  './js/editor.js',
  './js/examples.js',
  './js/icons.js',
  './js/info.js',
  './js/library.js',
  './js/netlist.js',
  './js/partEditor.js',
  './js/plot.js',
  './js/sim.js',
  './js/store.js',
  './js/tools.js',
  './js/design.js',
  './js/fab.js',
  './examples/ble-tag-board.cwb.json',
  './examples/esp32s3-imu-mag.cwb.json',
  './js/power.js',
  './js/battery.js',
  './js/battools.js',
  './js/refView.js',
  './js/ref/components-a.js',
  './js/ref/components-b.js',
  './js/ref/theory.js',
  './js/units.js',
  './js/rfmath.js',
  './js/footprints.js',
  './js/pcb.js',
  './js/pcbView.js',
  './js/pcbtools.js',
  './js/courseView.js',
  './js/course/modules-a.js',
  './js/course/modules-b.js',
  './js/course/starters.js',
  './js/ref/pcb.js',
  './js/agent/agent.js',
  './js/agent/agentView.js',
  './js/agent/prompt.js',
  './js/agent/tools.js',
  './js/vendor/anthropic-sdk.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()));
    }),
  );
});
