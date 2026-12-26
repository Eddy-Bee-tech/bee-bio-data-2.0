/* BEE BIO-DATA 2.0 service worker
 * Strategy:
 *  - Same-origin GET of the app shell / static bundles: network first, fall back to cache (offline start).
 *  - Navigation requests: network first, fall back to cached "/" so the app opens offline.
 *  - API calls (/api), storage (/manus-storage), maps proxy and websockets are never cached:
 *    field data itself lives in the app (AsyncStorage drafts + sync queue).
 */
const VERSION = "beebio-v1";
const SHELL_CACHE = `${VERSION}-shell`;
const RUNTIME_CACHE = `${VERSION}-runtime`;
const SHELL_URLS = ["/", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_URLS.map((u) => new Request(u, { cache: "reload" }))))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

function isBypassed(url, request) {
  if (request.method !== "GET") return true;
  if (url.origin !== self.location.origin) return true;
  const p = url.pathname;
  return (
    p.startsWith("/api/") ||
    p.startsWith("/manus-storage/") ||
    p.startsWith("/v1/") ||
    p.includes("/hot-update.") ||
    p.includes("sockjs-node") ||
    p.endsWith("/browser-sync/browser-sync-client.js")
  );
}

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === "basic") {
      cache.put(request, response.clone()).catch(() => undefined);
    }
    return response;
  } catch (err) {
    const cached = await cache.match(request, { ignoreSearch: cacheName === RUNTIME_CACHE });
    if (cached) return cached;
    if (request.mode === "navigate") {
      const shell = await caches.match("/", { ignoreSearch: true });
      if (shell) return shell;
    }
    throw err;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (isBypassed(url, request)) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, SHELL_CACHE));
    return;
  }
  event.respondWith(networkFirst(request, RUNTIME_CACHE));
});
