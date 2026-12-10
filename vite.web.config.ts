/** Página de consulta (solo lectura) que se puede alojar como sitio estático. */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `connect-src 'none'`: una vez cargada, la página no puede enviar datos a ningún servidor
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "worker-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data:",
  "connect-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export default defineConfig({
  root: 'src/web',
  base: './',
  plugins: [
    react(),
    {
      name: 'aegis-csp',
      apply: 'build',
      transformIndexHtml: () => [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
          injectTo: 'head-prepend',
        },
      ],
    },
  ],
  build: {
    outDir: '../../dist-web',
    emptyOutDir: true,
    modulePreload: { polyfill: false },
  },
  preview: { port: 4173, strictPort: true },
});
