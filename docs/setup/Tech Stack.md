---
tags: [setup, decisions]
---
# Tech Stack

Back to [[index]].

## In use

| Area | Library | Why | Where |
| --- | --- | --- | --- |
| UI | **React 19** | Required by the project spec (`project.md`). | everywhere |
| Language | **TypeScript** | The app is built around JSON data files with fixed schemas ([[Data Files]]); types catch schema mistakes early. | `tsconfig.json` |
| Build | **Vite 8** | The standard React build tool (Create React App is deprecated). Fast dev server. | `vite.config.ts` |
| PWA | **vite-plugin-pwa** | Generates the web app manifest and a service worker (`registerType: autoUpdate`). | `vite.config.ts`, see [[#PWA]] |
| State | **zustand** | Small global stores without Redux boilerplate; `persist` middleware saves them to `localStorage`. | `src/app/uiStore.ts`, `src/features/settings/settingsStore.ts` |
| Tiles & tabs | **dockview** | VS Code-style split tiles, tab drag & drop and layout serialization for the [[Canvas and Tiles]]. Chosen over `flexlayout-react` for its active maintenance and React-first API. | planned: `src/app/layout/Canvas.tsx` |
| Schema validation | **zod** | Validate JSON files on load; later derive the TypeScript types in `src/types/` from zod schemas ([[Data Files]]). | planned: `src/types/` |
| File access | **browser-fs-access** | File System Access API with fallbacks for Firefox/Safari ([[Campaign Vault]]). | planned: `src/features/campaign/` |
| Persistence | **idb-keyval** | Store folder handles, recent campaigns and UI state in IndexedDB. | planned |
| Drag & drop | **@dnd-kit/core** | Moving files in the tree, reordering initiative. | planned |
| Icons | own SVG set | Flat, single-colour, bold-stroke icons in an Obsidian-like style, drawn for this project. | `src/icons/`, see [[Icons]] |
| Fonts | **Alegreya Sans** + **Alegreya** via Fontsource | Freely licensed (OFL 1.1), bundled for offline use. | `src/main.tsx`, see [[Visual Style#Typography]] |
| Styling | Plain CSS + CSS variables | Theme tokens for light/dark mode, see [[Visual Style]]. | `src/styles/` |
| Tests | **Vitest** + **Testing Library** (+ jsdom, jest-dom) | Native to Vite; unit and component tests. | see [[Tooling]] |
| Code quality | **ESLint** (typescript-eslint, react-hooks, react-refresh) + **Prettier** | Consistent style, catches hook mistakes. | see [[Tooling]] |
| CI | **GitHub Actions** | Lint, format check, tests and build on every push to `main` and every PR. | `.github/workflows/ci.yml`, see [[Tooling#CI]] |

Libraries marked *planned* are installed but not used yet; they are wired in during the roadmap phase that needs them.

Removed: `lucide-react`. Lucide is the icon set Obsidian itself uses, and the goal is a similar style without the same icons, so the project draws its own ([[Icons]]).

Not used: a router (the app is a single window; add `react-router` only if needed).

## PWA

`vite-plugin-pwa` runs during `npm run build` and emits `manifest.webmanifest`, `sw.js` and a Workbox runtime into `dist/`. The service worker precaches the built app so it works offline and updates itself automatically. It also precaches the Latin font files; other font subsets are cached the first time they are used (`workbox` options in `vite.config.ts`). The dev server does not register a service worker. The manifest currently uses `favicon.svg` as its only icon; PNG icons (192/512, maskable) are still on the roadmap (Phase 7).

`package.json` has an `overrides` entry that makes `workbox-build` (a dependency of vite-plugin-pwa) use `glob` 15 instead of the deprecated `glob` 11, which removes the deprecation warning and the `npm audit` findings for glob and minimatch. Remove it once `workbox-build` ships with a current `glob`.

## Adding a dependency

Propose it here first (area, library, why, alternatives), get approval, then install and move it to the table above.

## Related
- [[Tooling]]
- [[Getting Started]]
- [[Project Structure]]
