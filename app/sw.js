// Service worker: tüm uygulama dosyalarını ilk açılışta önbelleğe alır; sonra internetsiz çalışır.
importScripts("precache-manifest.js"); // self.PRECACHE = { version, files }
const CACHE = "kerem-" + self.PRECACHE.version;
// İndirilen ses kayıtları ayrı ve kalıcı önbellekte durur: uygulama güncellenince silinmez.
const MEDIA = "kerem-media";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(self.PRECACHE.files)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("kerem-") && k !== CACHE && k !== MEDIA).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = (await cache.match(req, { ignoreSearch: true })) || (await (await caches.open(MEDIA)).match(req, { ignoreSearch: true }));
    if (hit) return hit;
    try {
      const res = await fetch(req);
      // Sonradan eklenen ses kayıtları kalıcı önbelleğe, diğer dosyalar sürüm önbelleğine yazılır.
      if (res.ok && res.type === "basic") (await caches.open(/\/assets\/audio\//.test(req.url) ? MEDIA : CACHE)).put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === "navigate") return (await cache.match("./")) || (await cache.match("index.html"));
      throw err;
    }
  })());
});
