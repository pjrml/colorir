// Guarda a app em cache para funcionar sem internet.
const VERSION = 'colorir-v5';
const CORE = ['./', 'index.html', 'style.css', 'app.js', 'objetos.js', 'catalog.js', 'paginas/indice.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'fontes/cormorant-500.woff2', 'fontes/cormorant-600.woff2', 'fontes/jost-400.woff2', 'fontes/jost-500.woff2', 'imagens/mesa.png', 'imagens/grao.png',
  ...['natal', 'floresta', 'selva', 'oceano', 'aves', 'raposas', 'caes', 'gatos', 'animais', 'monumentos', 'paisagens', 'mortos', 'jardins', 'mandalas', 'vitrais', 'quilts', 'espirografos', 'mosaicos'].map(c => `imagens/capa-${c}.webp`)];
const LAZY = ['vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(CORE);
    c.addAll(LAZY).catch(() => {});
    self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});
// A app envia a lista de páginas a guardar; só se descarregam as que ainda faltam.
self.addEventListener('message', (e) => {
  if (!Array.isArray(e.data?.guardar)) return;
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    for (const f of e.data.guardar) if (!await c.match(f)) await c.add(f).catch(() => {});
  })());
});
// Rede primeiro (para receber atualizações), cache se estiver offline.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    try {
      const r = await fetch(e.request);
      if (r.ok) c.put(e.request, r.clone());
      return r;
    } catch {
      return (await c.match(e.request, { ignoreSearch: true })) || (await c.match('index.html'));
    }
  })());
});
