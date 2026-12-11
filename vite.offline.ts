/** Genera el service worker que deja la página de consulta disponible sin internet. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

export function offlinePlugin(publicDir: string): Plugin {
  return {
    name: 'aegis-offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const extras = readdirSync(publicDir);
      const files = ['./', ...Object.keys(bundle).filter((f) => f !== 'index.html'), ...extras].sort();
      // El nombre de la caché cambia cuando cambia cualquier archivo
      const hash = createHash('sha256').update(files.join('|'));
      const page = bundle['index.html'];
      if (page?.type === 'asset') hash.update(String(page.source));
      for (const file of extras) hash.update(readFileSync(`${publicDir}/${file}`));
      const version = hash.digest('hex').slice(0, 12);

      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `// Solo guarda los archivos de la propia página. La bóveda nunca pasa por aquí.
const CACHE = 'aegisvault-${version}';
const FILES = ${JSON.stringify(files)};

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
`,
      });
    },
  };
}
