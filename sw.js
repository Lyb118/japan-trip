/* Service Worker for 行旅手账 PWA — v29 防版本撕裂 + 整组核心缓存更新 + 504 离线兜底 */
const CACHE_NAME = "japan-trip-v29";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest?v=9",
  "./css/v28-multitrip.css",
  "./js/country-presets.js",
  "./js/trip-store.js",
  "./js/trip-editors.js",
  "./icon-180-v4.png"
];
/* icon-512 is large: soft-prewarm only, never block install */
const SOFT_ASSETS = [
  "./icon-512-v4.png"
];
/* HTML + JS + CSS share one unified Network-First strategy & atomic group refresh */
const CORE_CODE_ASSETS = [
  "./index.html",
  "./css/v28-multitrip.css",
  "./js/country-presets.js",
  "./js/trip-store.js",
  "./js/trip-editors.js"
];
const NETWORK_TIMEOUT_MS = 3000;

function assetUrl(path) {
  return new URL(path, self.location.href).href;
}

function offlineResponse() {
  return new Response("", { status: 504, statusText: "Offline" });
}

function isCoreCode(url) {
  const p = url.pathname;
  return p.endsWith("/") ||
    p.endsWith("/index.html") ||
    /\/js\/[^/]+\.js$/.test(p) ||
    /\/css\/[^/]+\.css$/.test(p);
}

function isHtmlRequest(req, url) {
  return req.mode === "navigate" ||
    (req.headers.get("accept") || "").includes("text/html") ||
    url.pathname.endsWith("/") ||
    url.pathname.endsWith("/index.html");
}

function fetchWithTimeout(req, timeoutMs) {
  return new Promise((resolve, reject) => {
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      if (ctrl) {
        try { ctrl.abort(); } catch (e) {}
      }
      reject(new Error("network timeout"));
    }, timeoutMs);
    fetch(req, ctrl ? { signal: ctrl.signal } : undefined).then((res) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      resolve(res);
    }).catch((err) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function refreshCoreAssets(cache) {
  const tasks = CORE_CODE_ASSETS.map(async (path) => {
    try {
      const abs = assetUrl(path);
      const res = await fetch(new Request(abs, { cache: "reload" }));
      if (res && res.ok) {
        await cache.put(abs, res.clone());
        if (path === "./index.html") {
          await cache.put(assetUrl("./"), res.clone());
        }
      }
    } catch (e) {}
  });
  await Promise.all(tasks);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      /* cache: "reload" bypasses GitHub Pages 10-min HTTP cache so new deployments land atomically */
      const coreReqs = CORE_ASSETS.map((url) => new Request(assetUrl(url), { cache: "reload" }));
      await cache.addAll(coreReqs);
      /* Soft prewarm big icon without blocking install */
      SOFT_ASSETS.forEach((url) => {
        const abs = assetUrl(url);
        cache.add(new Request(abs, { cache: "reload" })).catch(() => {});
      });
    })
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

async function matchHtmlCache(req) {
  try {
    const direct = await caches.match(req, { ignoreSearch: true });
    if (direct) return direct;
    const canonical = await caches.match(assetUrl("./index.html"));
    if (canonical) return canonical;
    const root = await caches.match(assetUrl("./"));
    if (root) return root;
  } catch (e) {}
  return null;
}

async function handleHtml(req) {
  const cached = await matchHtmlCache(req);
  try {
    const res = await fetchWithTimeout(req, NETWORK_TIMEOUT_MS);
    if (res && res.ok) {
      const cache = await caches.open(CACHE_NAME);
      let changed = !cached;
      if (!changed) {
        try {
          const newTxt = await res.clone().text();
          const oldTxt = await cached.clone().text();
          changed = (newTxt !== oldTxt);
        } catch (e) { changed = true; }
      }
      await cache.put(assetUrl("./index.html"), res.clone());
      await cache.put(assetUrl("./"), res.clone());
      if (changed) {
        /* Update the whole JS/CSS group before the new HTML is used offline, with a hard cap */
        await Promise.race([refreshCoreAssets(cache), delay(3000)]);
      }
      return res;
    }
    return cached || offlineResponse();
  } catch (e) {
    return cached || offlineResponse();
  }
}

async function handleCoreCode(req, url) {
  /* No ignoreSearch here: exact JS/CSS URL match prevents new-HTML + old-JS mismatch */
  let cached = null;
  try {
    cached = await caches.match(url.href, { ignoreSearch: false });
  } catch (e) { cached = null; }
  try {
    const res = await fetchWithTimeout(req, NETWORK_TIMEOUT_MS);
    if (res && res.ok) {
      const cache = await caches.open(CACHE_NAME);
      try { await cache.put(url.href, res.clone()); } catch (e) {}
      return res;
    }
    return cached || offlineResponse();
  } catch (e) {
    return cached || offlineResponse();
  }
}

async function handleStatic(req) {
  const cached = await caches.match(req, { ignoreSearch: true });
  const networkFetch = fetch(req).then((res) => {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
    }
    return res;
  }).catch(() => cached || offlineResponse());
  return cached || networkFetch;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (isHtmlRequest(req, url)) {
    event.respondWith(handleHtml(req));
    return;
  }

  if (isCoreCode(url)) {
    event.respondWith(handleCoreCode(req, url));
    return;
  }

  /* Icons & manifest: Cache-First with background refresh; never resolve undefined */
  event.respondWith(handleStatic(req));
});
