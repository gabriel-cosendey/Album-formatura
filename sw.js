/* Service worker: deixa o app abrindo rápido e instalável.
   Fotos e Supabase nunca passam pelo cache. */
const VERSAO = "album-v6";
const BASE = ["./", "index.html", "admin.html", "config.js", "css/style.css", "js/icones.js", "js/store.js",
  "js/convidado.js", "js/admin.js", "vendor/supabase.js", "vendor/jszip.min.js", "vendor/qrcode.js",
  "icones/icone-192.png", "icones/icone-512.png", "manifest.webmanifest"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // rede primeiro (pega alterações do config.js), cache como reserva
  e.respondWith(
    fetch(e.request).then(r => {
      const copia = r.clone();
      caches.open(VERSAO).then(c => c.put(e.request, copia));
      return r;
    }).catch(() => caches.match(e.request))
  );
});
