// Guarda os arquivos do app no celular para ele abrir sem internet.
// Ao mudar qualquer arquivo do app, aumente a VERSAO para o celular baixar a nova versão.
const VERSAO = 'inspecao-v1.2.0';
const ARQUIVOS = [
  './',
  'index.html',
  'app.css',
  'config.js',
  'manifest.webmanifest',
  'js/app.js',
  'js/db.js',
  'js/api.js',
  'js/camera.js',
  'js/seed.js',
  'fonts/open-sans-latin-400-normal.woff2',
  'fonts/open-sans-latin-600-normal.woff2',
  'fonts/open-sans-latin-700-normal.woff2',
  'fonts/open-sans-latin-800-normal.woff2',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (ev) => {
  // cache: 'reload' para não pegar arquivo antigo guardado pelo navegador.
  ev.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // servidor e Google: sempre pela rede
  // Arquivos de atualização: só pela rede, nunca guardados (senão o app não via a versão nova).
  if (/\/(versao\.json|atualizar\.html|sw\.js)$/.test(url.pathname)) return;
  // config.js: tenta a rede primeiro (endereço do servidor pode mudar), cai para o guardado.
  if (url.pathname.endsWith('/config.js')) {
    ev.respondWith(fetch(req).then((r) => { const c = r.clone(); caches.open(VERSAO).then((k) => k.put(req, c)); return r; }).catch(() => caches.match(req)));
    return;
  }
  ev.respondWith(
    caches.match(req, { ignoreSearch: true }).then((guardado) => guardado || fetch(req).then((r) => {
      if (r.ok) { const c = r.clone(); caches.open(VERSAO).then((k) => k.put(req, c)); }
      return r;
    }).catch(() => (req.mode === 'navigate' ? caches.match('index.html') : undefined)))
  );
});
