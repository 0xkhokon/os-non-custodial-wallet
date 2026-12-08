// OS Non-custodial Wallet service worker (PWA offline app shell only).
// SECURITY: only same-origin GET requests for the app shell are cached.
// Cross-origin requests (blockchain RPC/APIs) are NEVER cached or
// intercepted, and nothing sensitive (seed, vault, balances) is stored
// here — the encrypted vault lives in localStorage, keys only in memory.
const CACHE = "os-wallet-shell-v1";
self.addEventListener("install", (e) => { self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
  ).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return; // network only
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      const network = fetch(e.request).then((res) => {
        if (res.ok) cache.put(e.request, res.clone());
        return res;
      }).catch(() => hit);
      // App shell: cache-first for instant/offline start, refresh in background.
      return hit || network;
    })
  );
});
