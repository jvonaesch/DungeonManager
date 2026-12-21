---
tags: [setup, decisions]
---
# Tech Stack

Back to [[index]].

## In use

| Area              | Library                                                                   | Why                                                                                                                                                                                                                                            | Where                                                           |
| ----------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| UI                | **React 19**                                                              | Required by the project spec (`project.md`).                                                                                                                                                                                                   | everywhere                                                      |
| Language          | **TypeScript**                                                            | The app is built around JSON data files with fixed schemas ([[Data Files]]); types catch schema mistakes early.                                                                                                                                | `tsconfig.json`                                                 |
| Build             | **Vite 8**                                                                | The standard React build tool (Create React App is deprecated). Fast dev server.                                                                                                                                                               | `vite.config.ts`                                                |
| PWA               | **vite-plugin-pwa**                                                       | Generates the web app manifest and a service worker (`registerType: autoUpdate`).                                                                                                                                                              | `vite.config.ts`, see [[#PWA]]                                  |
| State             | **zustand**                                                               | Small global stores without Redux boilerplate; `persist` middleware saves them to `localStorage`.                                                                                                                                              | `src/app/uiStore.ts`, `src/features/settings/settingsStore.ts`  |
| Tiles & tabs      | **dockview-react**                                                        | VS Code-style split tiles, tab drag & drop and layout serialization for the [[Canvas and Tiles]]. Chosen over `flexlayout-react` for its active maintenance and React-first API. (The plain `dockview` package has no React binding.)          | `src/app/layout/Canvas.tsx`, `src/features/workspace/`          |
| Schema validation | **zod**                                                                   | Validates JSON files on load; the TypeScript types in `src/types/` are derived from the zod schemas ([[Data Files]]).                                                                                                                          | `src/types/`                                                    |
| File access       | File System Access API + **browser-fs-access**                            | Read/write folders in Chrome/Edge; browser-fs-access reads a folder once in Firefox/Safari ([[Campaign Vault]]).                                                                                                                               | `src/features/campaign/`                                        |
| Persistence       | **idb-keyval**                                                            | Stores the folder handles of recent campaigns in IndexedDB.                                                                                                                                                                                    | `src/features/campaign/recent.ts`                               |
| Drag & drop       | **@dnd-kit/core**                                                         | Reordering the initiative list. The file tree uses native HTML drag & drop, which is enough there.                                                                                                                                             | planned: Phase 6                                                |
| Markdown editor   | **CodeMirror 6** (`@codemirror/state`, `view`, `commands`, `language`, `autocomplete`) + **@lezer/markdown** | The live-preview editor of the [[Text View]]: styled markdown while typing, `[[` autocomplete. The file stays plain markdown. Lazy-loaded (about 120 kB gzip, in its own chunk). `@codemirror/lang-markdown` is not used: it pulls in the HTML, CSS and JavaScript languages. | `src/features/text/LiveEditor.tsx`, `livePreview.ts` |
| Icons             | own SVG set                                                               | Flat, single-colour, bold-stroke icons in an Obsidian-like style, drawn for this project.                                                                                                                                                      | `src/icons/`, see [[Icons]]                                     |
| Fonts             | **Alegreya Sans** + **Alegreya** via Fontsource                           | Freely licensed (OFL 1.1), bundled for offline use.                                                                                                                                                                                            | `src/main.tsx`, see [[Visual Style#Typography]]                 |
| Styling           | Plain CSS + CSS variables                                                 | Theme tokens for light/dark mode, see [[Visual Style]].                                                                                                                                                                                        | `src/styles/`                                                   |
| Tests             | **Vitest** + **Testing Library** (+ jsdom, jest-dom)                      | Native to Vite; unit and component tests.                                                                                                                                                                                                      | see [[Tooling]]                                                 |
| Code quality      | **ESLint** (typescript-eslint, react-hooks, react-refresh) + **Prettier** | Consistent style, catches hook mistakes.                                                                                                                                                                                                       | see [[Tooling]]                                                 |
| Desktop app       | **Electron** + **@electron/packager** (dev only)                          | Packages `dist/` with its own Chromium into a portable app for Windows, Linux and macOS; the File System Access API works as in Chrome. Chosen over Tauri, which uses the system webview (no File System Access API in WebKit) and needs Rust. | `desktop/`, `scripts/package-desktop.mjs`, see [[#Desktop app]] |
| Windows setup     | **Inno Setup** (build tool, not npm)                                      | Builds the setup wizard `…-setup.exe` with an uninstaller, shortcuts and in-place updates. Free and the usual choice for small Windows apps; no npm package needed (electron-builder's NSIS target would add one). | `desktop/installer/windows/DungeonManager.iss`, see [[Desktop App#Setup wizard]] |
| CI                | **GitHub Actions**                                                        | Audit, lint, format check, mandatory tests and build once per push to `main`, PR or tag (reusable `test.yml`); all tests by hand and nightly (`voluntary-tests.yml`); desktop packages on demand or per version tag.                                                                                                                       | `.github/workflows/test.yml`, `ci.yml`, see [[Tooling#CI]] |

Libraries marked *planned* are installed but not used yet; they are wired in during the roadmap phase that needs them.

Removed: `lucide-react`. Lucide is the icon set Obsidian itself uses, and the goal is a similar style without the same icons, so the project draws its own ([[Icons]]).

External services (no npm package): the **D&D 5e API** (`dnd5eapi.co`, open source, CORS enabled) for searching the SRD, and **Open5e** (`api.open5e.com`, open source, CORS enabled) for A5e and other third-party content, both fetched with plain `fetch` on demand; nothing is bundled. See [[SRD Import]].

Not used: a router (the app is a single window; add `react-router` only if needed).

## PWA

`vite-plugin-pwa` runs during `npm run build` and emits `manifest.webmanifest`, `sw.js` and a Workbox runtime into `dist/`. The service worker precaches the built app so it works offline; new versions wait until the user agrees to reload. It also precaches the PNG icons and the Latin font files; other font subsets are cached the first time they are used (`workbox` options in `vite.config.ts`). The dev server does not register a service worker. Icons, offline behaviour, updates, the install button and deployment are described in [[PWA and Release]].

`package.json` has an `overrides` entry that makes `workbox-build` (a dependency of vite-plugin-pwa) use `glob` 15 instead of the deprecated `glob` 11, which removes the deprecation warning and the `npm audit` findings for glob and minimatch. Remove it once `workbox-build` ships with a current `glob`.

A second `overrides` entry makes `@capacitor/cli` use `tar` 8 instead of `tar` 7: every `tar` up to 8.0.1 has high-severity `npm audit` findings (symlink escapes and denial of service when extracting archives), and `@capacitor/cli` (8.x and 9.x) still asks for `tar@^7.5.3`. The CLI only calls `tar.extract({ file, cwd })` to unpack its own platform templates, which works unchanged with `tar` 8. Remove the entry once `@capacitor/cli` depends on `tar` 8 or later. See [[Android App]].

`npm audit` runs with `--omit=dev` (production dependencies only). The desktop and Android build tools (`@capacitor/cli`, `native-run`, `xcode`, `@electron/packager`, `@electron/osx-sign`, `@electron/universal`) pull in `plist` 3.x, which has a high-severity finding (GHSA-rwwr-mcmf-whxp, recursion in the binary plist parser) that only matters for untrusted plist input at build time. An `overrides` entry for `plist` does not work: every fixed version (5.0.1 and later) is ESM-only without a default export, which breaks `import plist from 'plist'` in the packager (the Desktop workflow fails). Don't use `npm audit fix --force` either, it proposes a bogus downgrade to `@electron/packager@0.0.0`. Drop `--omit=dev` once those tools depend on a fixed `plist` themselves.

## Desktop app

`electron` and `@electron/packager` are dev dependencies: they never end up in `dist/`, so the website and PWA are unchanged. `package.json` has `"main": "desktop/main.cjs"` for Electron. The packaged app contains only `dist/` and `desktop/`. Details, the comparison with Tauri and the release workflow: [[Desktop App]].

## Android app

`@capacitor/core` is a dependency (it detects the native app and talks to the folder plugin; in the browser it does nothing). `@capacitor/cli` and `@capacitor/android` are dev dependencies used to build the APK. The folder picker is an own plugin inside `android/`, so no third-party Capacitor plugin is needed. Capacitor 8 rather than 9, because Capacitor 9's CLI needs Node 24. Details: [[Android App]].

## Adding a dependency

Propose it here first (area, library, why, alternatives), get approval, then install and move it to the table above.

## Related
- [[Tooling]]
- [[Getting Started]]
- [[Project Structure]]
- [[Desktop App]]
