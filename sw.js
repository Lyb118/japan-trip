/* Service Worker for 日本行 PWA — 离线可用 + 联网自动更新 */
const CACHE_NAME = "japan-trip-v10";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest?v=4",
  "./icon-180-v2.png",
  "./icon-512-v2.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isHtml = req.mode === "navigate" ||
    (req.headers.get("accept") || "").includes("text/html") ||
    url.pathname.endsWith("/") ||
    url.pathname.endsWith("/index.html");

  if (isHtml) {
    /* 页面走 Network-First：有网优先拿最新版并更新缓存，断网秒用缓存 */
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put("./index.html", copy.clone());
              cache.put("./", copy);
            });
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("./index.html") || caches.match("./")))
    );
    return;
  }

  /* 图标与清单走 Cache-First + 后台静默更新 */
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || networkFetch;
    })
  );
});
