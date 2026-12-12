---
tags: [setup]
---
# Getting Started

Back to [[index]].

## Requirements

- **Node.js ≥ 22.12** (required by Vite 8) and npm.
- A Chromium-based browser (Chrome, Edge) is recommended for development, since the [[Campaign Vault]] will rely on the File System Access API.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies. |
| `npm run dev` | Start the Vite dev server with hot reload (default `http://localhost:5173`). |
| `npm run build` | Type-check (`tsc -b`) and build the production bundle and PWA files into `dist/`. |
| `npm run preview` | Serve the production build locally. |
| `npm run desktop` | Build and start the desktop app (Electron), see [[Desktop App]]. |
| `npm run desktop:dist` | Build and package the portable desktop app for this system into `release/`. |
| `npm run typecheck` | Type-check only. |
| `npm run lint` / `npm test` | Lint and run the tests, see [[Tooling]]. |

## Trying the example data

`examples/example-campaign/` contains a small, playable **level 3 goblin dungeon crawl**, *The Goblin Warren*: three characters (including Snik, a goblin mage with a spell that embeds a random table), four creatures, five encounters, a party, random tables and lore texts (`lore/`). *Try the example campaign* in the app opens a copy of it in the browser's private storage; it also serves as a reference for the [[Stat Sheet Format]] and [[Initiative Format]].

## Releasing

`npm run build` produces a static site in `dist/` that is also an installable, offline-capable PWA. Deploying it (GitHub Pages workflow) is described in [[PWA and Release#Deploying]]. The portable desktop app for Windows, Linux and macOS is built by `npm run desktop:dist` or the *Desktop* workflow, see [[Desktop App#Releasing]].

## Viewing the docs

Open the `docs/` folder as a vault in Obsidian. See [[Documentation Guidelines]] for how pages are written and linked.

## Related
- [[Tooling]]
- [[Tech Stack]]
- [[Project Structure]]
- [[PWA and Release]]
- [[Desktop App]]
