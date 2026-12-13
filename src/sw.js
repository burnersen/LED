// LED Lauftext (https://github.com/burnersen/LED)
// Copyright (C) 2026 burnersen
// SPDX-License-Identifier: AGPL-3.0-only
//
// Service worker: keeps the app working without a network and picks up new
// versions on every start.
//   page:            network first (short timeout), cache as fallback
//   versioned files: cache first (their address changes with the version)
// The cache name carries the version; old caches are removed on activation.
// Without a network nothing fails: the cached copy answers.
const VERSION = '{{VERSION}}';
const CACHE = 'lauftext-' + VERSION;
const CORE = ['./', './?a=css&v=' + VERSION, './?a=js&v=' + VERSION, './?a=manifest', './?a=icon&s=180', './?a=icon&s=192', './?a=icon&s=512'];

self.addEventListener('install', (ev) => {
  ev.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(CORE.map((u) => fetch(u, { cache: 'no-store' }).then((r) => (r.ok ? c.put(u, r) : null)).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.indexOf('lauftext-') === 0 && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function withTimeout(p, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const a = url.searchParams.get('a');
  if (a === 'sw') return; // the browser checks the worker itself

  if (req.mode === 'navigate' || (!a && url.pathname === new URL('./', self.registration.scope).pathname)) {
    ev.respondWith(
      withTimeout(fetch(req, { cache: 'no-store' }), 4000)
        .then((r) => {
          if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('./', copy)).catch(() => {}); }
          return r;
        })
        .catch(() => caches.match('./').then((r) => r || caches.match(req)).then((r) => r || new Response('', { status: 503 })))
    );
    return;
  }

  ev.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r && r.ok && (url.searchParams.get('v') || a === 'icon' || a === 'manifest')) {
        const copy = r.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return r;
    }).catch(() => new Response('', { status: 504 })))
  );
});
