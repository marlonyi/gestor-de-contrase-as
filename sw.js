// Solo guarda los archivos de la propia página. La bóveda nunca pasa por aquí.
const CACHE = 'aegisvault-d5f4d69cb589';
const FILES = ["./","apple-touch-icon.png","assets/VaultDoor3D-Cup5RTVJ.js","assets/drag-measure-DM3_HrI1.js","assets/index-CBRoB69s.css","assets/index-CCf5FTie.js","assets/jetbrains-mono-cyrillic-400-normal-BEIGL1Tu.woff2","assets/jetbrains-mono-cyrillic-400-normal-ugxPyKxw.woff","assets/jetbrains-mono-cyrillic-600-normal-8K4wrrwR.woff","assets/jetbrains-mono-cyrillic-600-normal-EVf6-Yzo.woff2","assets/jetbrains-mono-greek-400-normal-B9oWc5Lo.woff","assets/jetbrains-mono-greek-400-normal-C190GLew.woff2","assets/jetbrains-mono-greek-600-normal-H7WoG9Et.woff2","assets/jetbrains-mono-greek-600-normal-mc2nkWzM.woff","assets/jetbrains-mono-latin-400-normal-6-qcROiO.woff","assets/jetbrains-mono-latin-400-normal-V6pRDFza.woff2","assets/jetbrains-mono-latin-600-normal-BfsvjouI.woff","assets/jetbrains-mono-latin-600-normal-C8RAYTDA.woff2","assets/jetbrains-mono-latin-ext-400-normal-Bc8Ftmh3.woff2","assets/jetbrains-mono-latin-ext-400-normal-fXTG6kC5.woff","assets/jetbrains-mono-latin-ext-600-normal-BfB_LPfz.woff2","assets/jetbrains-mono-latin-ext-600-normal-DObL3zCW.woff","assets/jetbrains-mono-vietnamese-400-normal-CqNFfHCs.woff","assets/jetbrains-mono-vietnamese-600-normal-OWROknRo.woff","assets/layout-fetched-BPhlxiLg.js","assets/manrope-cyrillic-wght-normal-DfGDO6bq.woff2","assets/manrope-greek-wght-normal-DYTlBpHj.woff2","assets/manrope-latin-ext-wght-normal-C-cYlMBm.woff2","assets/manrope-latin-wght-normal-B6Sd7_ZV.woff2","assets/manrope-vietnamese-wght-normal-CYN2vEce.woff2","assets/measure-BBORj31h.js","assets/oxanium-latin-ext-wght-normal-C7ptlTmX.woff2","assets/oxanium-latin-wght-normal-BwpvAp5U.woff2","assets/worker-CiG_k44v.js","icon-192.png","icon-512.png","icon-maskable-512.png","manifest.webmanifest"];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('aegisvault-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  // La página se pide primero a internet para recibir actualizaciones; sin señal, sale de la caché
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('./', { cacheName: CACHE })));
    return;
  }
  event.respondWith(
    caches.match(request, { cacheName: CACHE, ignoreSearch: true }).then((hit) => hit || fetch(request))
  );
});
