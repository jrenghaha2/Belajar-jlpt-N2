import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const rawBase = process.env.VITE_BASE_PATH || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
        manifest: {
          id: base,
          name: 'N2 Jago — Persiapan JLPT N2 & N3',
          short_name: 'N2 Jago',
          description: 'Aplikasi belajar JLPT N2 & N3 offline dengan SRS penuh, Listening, Mock Exam 180 poin, Dokkai 34 bacaan, dan Kanji per karakter.',
          theme_color: '#0f172a',
          background_color: '#f8fafc',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: base,
          scope: base,
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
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
          cleanupOutdatedCaches: true,
          clientsClaim: false,
          skipWaiting: false,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          globIgnores: [
            '**/assets/aistudio/**',
            '**/audio/listening/**',
            '**/src/assets/**',
            '**/japan_sakura_*.webp',
          ],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /\/assets\/japan_sakura_.*\.webp$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'n2jago-backdrop-images-v1',
                cacheableResponse: {statuses: [0, 200]},
                expiration: {maxEntries: 6, maxAgeSeconds: 60 * 60 * 24 * 365},
              },
            },
            {
              urlPattern: /\/audio\/listening\/.*\.mp3(\?.*)?$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'n2jago-listening-audio-v2',
                cacheableResponse: {statuses: [0, 200, 206]},
                rangeRequests: true,
                expiration: {maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 365},
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'google-fonts-stylesheets',
                expiration: {maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365},
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-webfonts',
                cacheableResponse: {statuses: [0, 200]},
                expiration: {maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365},
              },
            },
          ],
        },
        devOptions: {
          // Disabled in dev server to avoid Vite 8 `SendBeforeConnectError` from
          // vite-plugin-pwa's `registerDevSW` calling `import.meta.hot.send` before
          // HMR connects (or when DISABLE_HMR=true). Full PWA & SW run in production builds.
          enabled: false,
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      modulePreload: {
        resolveDependencies(_filename, deps) {
          return deps.filter((dep) => !dep.includes('data-') && !dep.includes('firebase-vendor'));
        },
      },
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('firebase')) return 'firebase-vendor';
              if (id.includes('react') || id.includes('scheduler')) return 'react-vendor';
              if (id.includes('lucide-react')) return 'icons-vendor';
            }
            if (id.includes('kanjiStrokePaths.json') || id.includes('/src/data/kanjiChars')) return 'data-kanjivg';
            if (id.includes('/src/data/dokkai')) return 'data-reading';
            if (id.includes('/src/data/listening')) return 'data-listening';
            if (
              id.includes('/src/data/vocab') ||
              id.includes('/src/data/kotoba') ||
              id.includes('/src/data/kanjiVocab') ||
              id.includes('/src/data/collocationsRubyData')
            ) {
              return 'data-vocab';
            }
            if (id.includes('/src/data/bunpou') || id.includes('/src/data/kontras')) return 'data-bunpou';
            if (id.includes('/src/data/onomatopoeia') || id.includes('/src/data/n2Traps')) return 'data-extra';
            if (
              id.includes('/src/data/n2ExamDrills') ||
              id.includes('/src/data/diagnostic') ||
              id.includes('/src/data/practice')
            ) {
              return 'data-drills';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
