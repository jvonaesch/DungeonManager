---
tags: [index]
---
# Dungeon Manager Docs

Welcome to the documentation of **Dungeon Manager**, a D&D companion web app (website + PWA) built with React. This folder functions as an [Obsidian](https://obsidian.md) vault: open `docs/` as a vault to browse the linked pages and the graph view.

> [!info] Where things live
> - **What** we build: `project.md` (repository root), the product specification.
> - **When** we build it: `todo.md` (repository root), the phased roadmap.
> - **How** it works: this vault.

## Project setup at a glance

| Topic | Summary | Details |
| --- | --- | --- |
| Tech stack | React 19 + TypeScript, bundled with Vite, PWA via vite-plugin-pwa. zustand, dockview, zod and friends installed for the coming phases. | [[Tech Stack]] |
| Quality | ESLint, Prettier, Vitest; GitHub Actions CI runs all of them. | [[Tooling]] |
| Running it | `npm install`, then `npm run dev` (Node ≥ 22.12). | [[Getting Started]] |
| Repository layout | `src/` app code split into `app/` (shell), `features/` (one folder per domain) and `types/` (data schemas); `docs/` this vault; `examples/` a sample campaign. | [[Project Structure]] |
| User data | Each campaign is a folder on the user's device with JSON data files, like an Obsidian vault. | [[Campaign Vault]] · [[Data Files]] |
| UI | Toolbar, collapsible sidebar with file tree, a canvas of tiles with tabs, and a settings dialog. | [[Window Layout]] · [[Canvas and Tiles]] |
| Look & feel | Cool slate dark and light themes, subtle "mana" accents, Alegreya fonts, own Obsidian-style icons; honours contrast and motion preferences. | [[Visual Style]] · [[Icons]] · [[Settings]] |
| Docs rules | Update the docs with every change; link generously. | [[Documentation Guidelines]] |

### How the pieces fit together

```mermaid
flowchart LR
    Folder[(Campaign folder<br/>JSON files)] -->|read / write| Vault[Campaign Vault<br/>features/campaign]
    Vault --> Sidebar[Sidebar file tree]
    Vault --> Canvas[Canvas: tiles and tabs]
    Canvas --> SSV[Stat Sheet View]
    Canvas --> IV[Initiative View]
    SSV --> Dice[Dice Roller]
    IV -. links to .-> SSV
```

1. The user opens a campaign folder; the [[Campaign Vault]] reads it into a file tree.
2. The [[Window Layout#Sidebar|sidebar]] shows that tree. Clicking a file opens it as a tab in the [[Canvas and Tiles|canvas]].
3. Each tab renders a view matching the file's `type` (see [[Data Files]]): the [[Stat Sheet View]] or the [[Initiative View]].
4. Clickable roll values open the [[Dice Roller]].
5. Edits are written back to the JSON file in the campaign folder.

## Map of content

### Setup
- [[Getting Started]]: install, run, build
- [[Tech Stack]]: libraries in use and why
- [[Tooling]]: linting, formatting, tests, CI
- [[Project Structure]]: what goes where in the repository

### Concepts
- [[Campaign Vault]]: campaign folders on disk
- [[Data Files]]: common rules for all JSON data files

### Data formats
- [[Stat Sheet Format]]
- [[Initiative Format]]

### User interface
- [[Window Layout]]
- [[Canvas and Tiles]]
- [[Stat Sheet View]]
- [[Initiative View]]
- [[Dice Roller]]
- [[Settings]]
- [[Visual Style]]
- [[Icons]]

### Conventions
- [[Documentation Guidelines]]

## Status

Phases 0 and 1 of the roadmap are complete: tooling and CI are in place, and the app shell (toolbar, collapsible sidebar, welcome tile, settings dialog) is styled and saves its state. The file tree still shows demo data until Phase 2. Pages mark unimplemented parts with `Status: planned`.
