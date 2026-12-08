/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
// PWA setup: see docs/setup/Tech Stack.md#PWA
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Dungeon Manager',
        short_name: 'Dungeon Mgr',
        description: 'D&D campaign manager: stat sheets, initiative and dice, stored in your own campaign folder.',
        theme_color: '#1e2430',
        background_color: '#151a23',
        display: 'standalone',
        start_url: '/',
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: {
        // App shell plus the Latin font files, so the UI renders offline with the right fonts.
        globPatterns: ['**/*.{js,css,html,svg}', '**/*-latin-*-normal-*.woff2'],
        // Other font subsets (Greek, Cyrillic, ...) are cached the first time they are used.
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === 'font',
            handler: 'CacheFirst',
            options: { cacheName: 'fonts', expiration: { maxEntries: 40 } },
          },
        ],
      },
    }),
  ],
  build: {
    // The app is a single offline-first PWA, precached as a whole, so one larger bundle is fine.
    // dockview and zod make up most of it. Revisit with lazy-loaded views in Phase 4+.
    chunkSizeWarningLimit: 1000,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
