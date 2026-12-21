// Keeps the page for the next visit and offline. Bump CACHE when espeak/ or practice/lex/ change.
// espeak/ (the engine and the data of each language, never change between releases), vendor/
// (libraries in folders named with their version) and practice/lex/ (Pronunciada's lexicons, pinned): cache first.
// everything else: network first, so a new release shows at once; the cache answers when offline,
// or when the network has not answered after NETWORK_TIMEOUT (a slow or hanging connection).
// only caches named "vietify-*" are pruned: others (the scorer files, "scorer-1") belong to the page code
const CACHE = "vietify-3";
const NETWORK_TIMEOUT = 3000;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("vietify-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return; // network voices and the like pass through
  const cacheFirst = url.pathname.includes("/espeak/") || url.pathname.includes("/vendor/") || url.pathname.includes("/practice/lex/");
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      if (cacheFirst && cached) return cached;
      const network = fetch(request).then((response) => {
        if (response.ok) cache.put(request, response.clone());
        return response;
      });
      if (!cached) return network;
      const late = new Promise((resolve) => setTimeout(() => resolve(cached), NETWORK_TIMEOUT));
      return Promise.race([network, late]).catch(() => cached);
    }),
  );
});
