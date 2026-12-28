/* Service Worker for 行旅手账 PWA — 多趟离线可用 + 弱网 3 秒兜底 + 按需更新 */
const CACHE_NAME = "japan-trip-v28";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest?v=9",
  "./css/v28-multitrip.css",
  "./js/country-presets.js",
  "./js/trip-store.js",
  "./js/trip-editors.js",
  "./icon-180-v4.png",
  "./icon-512-v4.png"
];
const HTML_NETWORK_TIMEOUT_MS = 3000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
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

function matchHtmlCache(req) {
  return caches.match(req, { ignoreSearch: true })
    .then((hit) => hit || caches.match("./index.html", { ignoreSearch: true }) || caches.match("./", { ignoreSearch: true }));
}

function cacheHtmlResponse(res) {
  if (!res || !res.ok) return;
  const copy = res.clone();
  caches.open(CACHE_NAME).then((cache) => {
    cache.put("./index.html", copy.clone());
    cache.put("./", copy);
  });
}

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
    /* 页面走 Network-First（带 3 秒弱网超时兜底）：有缓存时 3 秒未响应立即回退离线缓存防白屏 */
    event.respondWith(
      matchHtmlCache(req).then((cached) => {
        if (!cached) {
          return fetch(req).then((res) => {
            cacheHtmlResponse(res);
            return res;
          });
        }
        return new Promise((resolve) => {
          let settled = false;
          const ctrl = typeof AbortController === "function" ? new AbortController() : null;
          const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            if (ctrl) {
              try { ctrl.abort(); } catch (e) {}
            }
            resolve(cached);
          }, HTML_NETWORK_TIMEOUT_MS);

          fetch(req, ctrl ? { signal: ctrl.signal } : undefined)
            .then((res) => {
              clearTimeout(timer);
              cacheHtmlResponse(res);
              if (!settled) {
                settled = true;
                resolve(res && res.ok ? res : cached);
              }
            })
            .catch(() => {
              clearTimeout(timer);
              if (!settled) {
                settled = true;
                resolve(cached);
              }
            });
        });
      })
    );
    return;
  }

  /* 图标与清单走 Cache-First（忽略查询参数） + 后台静默更新 */
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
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
