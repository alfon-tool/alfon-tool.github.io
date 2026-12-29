'use strict';
// Holds only the tool's own files. The phone book never reaches this worker.
const CACHE = 'alfon-1', FILES = ['./', 'manifest.json', 'icon-192.png', 'icon-512.png'];
const fresh = (url, ms) => fetch(url, {cache: 'no-store', signal: AbortSignal.timeout(ms)}).then(r => { if (!r.ok) throw new Error(r.status); return r; });

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'no-store'}))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('alfon-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const page = e.request.mode === 'navigate', scope = self.registration.scope;
  if (page && u.origin + u.pathname !== scope && u.origin + u.pathname !== scope + 'index.html') return;
  const key = page ? scope : u.origin + u.pathname;
  if (!page && !FILES.some(f => new URL(f, scope).href === key)) return;
  e.respondWith((async () => {               // network first, saved copy when offline or slow
    const c = await caches.open(CACHE);
    try { const r = await fresh(key, 4000), body = await r.blob(), copy = new Response(body, {headers: {'Content-Type': r.headers.get('Content-Type') || ''}}); await c.put(key, copy.clone()); return copy; }
    catch { return (await c.match(key)) || Response.error(); }
  })());
});

self.addEventListener('message', e => {
  if (e.data !== 'version' || !e.ports[0]) return;
  e.waitUntil(fresh('version.json', 6000).then(r => r.json()).then(j => e.ports[0].postMessage(String(j.version)), () => e.ports[0].postMessage(null)));
});
