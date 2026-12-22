/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
// PWA setup: see docs/setup/PWA and Release.md
// The "latest" preview site (docs/setup/PWA and Release.md#Latest preview) is built with VITE_BUILD_BRANCH set:
// it has no service worker or manifest, so a reload always loads the newest deployed build.
const latestPreview = !!process.env.VITE_BUILD_BRANCH;

export default defineConfig({
  // Hosting under a sub-path (GitHub Pages): build with `npm run build -- --base=/DungeonManager/`,
  // see .github/workflows/deploy.yml. Everything else (manifest, service worker) uses relative paths.
  plugins: [
    react(),
    VitePWA({
      disable: latestPreview,
      // New versions wait until the user agrees to reload (see src/app/pwa/), so unsaved edits are never lost.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon-180.png'],
      manifest: {
        name: 'Dungeon Manager',
        short_name: 'Dungeon Mgr',
        description: 'D&D campaign manager: stat sheets, initiative and dice, stored in your own campaign folder.',
        theme_color: '#1e2430',
        background_color: '#151a23',
        display: 'standalone',
        // Relative, so the app also works under a sub-path such as GitHub Pages.
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        // The /latest/ preview lives under the stable site's scope: never answer it with the stable app shell.
        // The OAuth redirect page (public/oauth-callback.html) is opened with ?code=…: it must reach the network, not the app shell.
        navigateFallbackDenylist: [/\/latest\//, /\/oauth-callback\.html/],
        // App shell plus the Latin font files, so the UI renders offline with the right fonts.
        globPatterns: ['**/*.{js,css,html,svg}', 'icons/*.png', '**/*-latin-*-normal-*.woff2'],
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
    // Two suites, see docs/setup/Tooling.md#Test suites:
    // - core (mandatory, `npm run test:mandatory`): logic, data formats, stores, desktop updater and build scripts.
    //   Fast; runs in every CI, deploy and release run.
    // - ui (voluntary): component tests that render views in jsdom. Most of the test time; the Voluntary tests
    //   workflow runs them together with core and reports which feature broke.
    // `npm test` runs both.
    projects: [
      { extends: true, test: { name: 'core', include: ['**/*.test.{ts,mjs}'], exclude: ['**/node_modules/**'] } },
      { extends: true, test: { name: 'ui', include: ['**/*.test.tsx'], exclude: ['**/node_modules/**'] } },
    ],
  },
});
