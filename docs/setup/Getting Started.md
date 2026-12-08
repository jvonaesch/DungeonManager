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
| `npm run typecheck` | Type-check only. |
| `npm run lint` / `npm test` | Lint and run the tests, see [[Tooling]]. |

## Trying the example data

`examples/example-campaign/` contains a small campaign (one character, one creature, one encounter). Once opening folders is implemented (roadmap Phase 2) you can open it from the app. Until then it serves as a reference for the [[Stat Sheet Format]] and [[Initiative Format]].

## Viewing the docs

Open the `docs/` folder as a vault in Obsidian. See [[Documentation Guidelines]] for how pages are written and linked.

## Related
- [[Tooling]]
- [[Tech Stack]]
- [[Project Structure]]
