/* Purple Wallet PWA service worker */
const CACHE = "purple-wallet-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/app.js",
  "./manifest.json",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-180.png"
];

self.addEventListener("install", (e)=>{
  e.waitUntil(
    caches.open(CACHE).then((c)=> c.addAll(ASSETS)).then(()=> self.skipWaiting())
  );
});

self.addEventListener("activate", (e)=>{
  e.waitUntil(
    caches.keys().then((keys)=> Promise.all(keys.map(k=> k!==CACHE ? caches.delete(k) : null)))
      .then(()=> self.clients.claim())
  );
});

self.addEventListener("fetch", (e)=>{
  const url = new URL(e.request.url);
  // Network-first for CoinGecko; otherwise cache-first.
  if (url.hostname.includes("coingecko.com")) return;

  e.respondWith(
    caches.match(e.request).then((cached)=>{
      if (cached) return cached;
      return fetch(e.request).then((res)=>{
        const copy = res.clone();
        caches.open(CACHE).then(c=> c.put(e.request, copy)).catch(()=>{});
        return res;
      }).catch(()=> cached);
    })
  );
});
