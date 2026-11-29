import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      {
        name: 'graceful-vite-ws-client',
        transform(code, id) {
          if (id.includes('vite/dist/client/client.mjs')) {
            const preambleFallback = `if (typeof window !== "undefined") { window.$RefreshReg$ = window.$RefreshReg$ || (() => {}); window.$RefreshSig$ = window.$RefreshSig$ || (() => (type) => type); window.__vite_plugin_react_preamble_installed__ = true; }\n`;
            return (
              preambleFallback +
              code
                .replace(
                  'reject(/* @__PURE__ */ new Error("WebSocket closed without opened."));',
                  'resolve();'
                )
                .replace(
                  'console.error(`[vite] failed to connect to websocket (${e}). `);',
                  'console.debug(`[vite] websocket connection skipped (${e}). `);'
                )
            );
          }
          return null;
        },
      },
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: null,
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'icon.svg'],
        manifest: {
          id: './',
          name: 'ACDC Safety & Daily Manpower Report',
          short_name: 'ACDC DMR',
          description: 'Mobile-first PWA for Safety Officer Daily Routine Inspection and Daily Manpower Report generation.',
          theme_color: '#0f172a',
          background_color: '#f6f7f5',
          display: 'standalone',
          orientation: 'portrait',
          start_url: './',
          scope: './',
          categories: ['business', 'productivity'],
          shortcuts: [
            { name: 'DMR Calendar', short_name: 'Calendar', url: './?tab=calendar' },
            { name: 'Workers', short_name: 'Workers', url: './?tab=attendance' },
            { name: 'Incident Report', short_name: 'Incidents', url: './?tab=incidents' },
          ],
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
          navigateFallback: 'index.html',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(process.cwd(), '.'),
      },
    },
    server: {
      hmr: false,
      watch: null,
      allowedHosts: true,
    },
  };
});
