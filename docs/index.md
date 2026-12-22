---
tags: [index]
---
# Dungeon Manager Docs

Welcome to the documentation of **Dungeon Manager**, a D&D companion web app (website + PWA + desktop app + Android app) built with React. This folder functions as an [Obsidian](https://obsidian.md) vault: open `docs/` as a vault to browse the linked pages and the graph view.

> [!info] Where things live
> - **What** we build: `project.md` (repository root), the product specification.
> - **When** we build it: `todo.md` (repository root), the phased roadmap.
> - **How** it works: this vault.

## Project setup at a glance

| Topic | Summary | Details |
| --- | --- | --- |
| Tech stack | React 19 + TypeScript, bundled with Vite, PWA via vite-plugin-pwa. zustand stores, dockview tiles, zod schemas. | [[Tech Stack]] |
| Quality | ESLint, Prettier, Vitest; GitHub Actions CI runs all of them. | [[Tooling]] |
| Running it | `npm install`, then `npm run dev` (Node ≥ 22.12). | [[Getting Started]] |
| Release | Static build that is also an offline-capable, installable PWA; GitHub Pages workflow. A portable desktop app (Electron, bundled Chromium) for Windows, Linux and macOS. | [[PWA and Release]] · [[Desktop App]] |
| Mobile | A phone layout below 700 px (one tab, floating Library / Roll / Files buttons, sidebar as a popup). An Android app (Capacitor APK) with real campaign folders through Android's folder picker. Planned: touch input. | [[Phone Layout]] · [[Android App]] · [[Mobile Rollout]] |
| Repository layout | `src/` app code split into `app/` (shell), `features/` (one folder per domain) and `types/` (data schemas); `docs/` this vault; `examples/` a sample campaign. | [[Project Structure]] |
| User data | Each campaign is a folder on the user's device with JSON data files, like an Obsidian vault. Open files autosave. | [[Campaign Vault]] · [[Data Files]] · [[Documents]] |
| UI | Toolbar, collapsible sidebar with file tree, a canvas of tiles with closeable tabs, and a settings dialog. | [[Window Layout]] · [[Canvas and Tiles]] · [[Command Palette]] · [[Backlinks]] |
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
3. Each tab renders a view matching the file's `type` (see [[Data Files]]): the [[Stat Sheet View]], the [[Initiative View]], the [[Party View]] or the [[Random Tables View]]. Markdown files (`.md`) are notes and open in the [[Text View]] instead.
4. Clickable roll values open the [[Dice Roller]].
5. Edits are written back to the JSON file in the campaign folder.

## Map of content

### Setup
- [[Getting Started]]: install, run, build
- [[Tech Stack]]: libraries in use and why
- [[Tooling]]: linting, formatting, tests, CI
- [[Project Structure]]: what goes where in the repository
- [[PWA and Release]]: icons, offline use, updates, install button, deployment
- [[Mobile Rollout]]: plan for phones and tablets (mobile web, PWA, later a store app)
- [[Android App]]: the Capacitor APK, its native folder picker, building, signing and installing it
- [[Desktop App]]: the portable Electron app for Windows, Linux and macOS, installing and updating it, building and releasing it
- [[Auto Updates]]: how the desktop and Android apps find, check and install new releases (experimental), and the keys it needs

### Concepts
- [[Campaign Vault]]: campaign folders on disk
- [[Data Files]]: common rules for all JSON data files
- [[Documents]]: open files, autosave and Ctrl+S, undo and redo (Ctrl+Z / Ctrl+Y), outside changes
- [[Game Systems]]: one game system per campaign (D&D 5e by default, Generic, experimental Draw Steel), extensions, sheet sections and `campaign.json`
- [[OAuth Login]]: how extensions log in to online services (OAuth) in the desktop, Android and web builds; `hostPlatform`
- [[Extension UI]]: toolbar buttons, tabs, a bottom strip and palette commands that extensions add
- [[External Extensions]]: importing extensions (`.dmext`) that add game systems, the host API, trust, building one
- [[Library Sources]]: features and items an extension brings to the library (the Steel Compendium for Draw Steel), the shared search result row
- [[Creature Sources]]: where an extension's creatures come from (the Steel Compendium for Draw Steel), search dialog, parsing options, imported files
- [[Draw Steel]]: the experimental Draw Steel extension (its own repository) and its example campaign
- [[Extension Packs]]: the design behind game systems and extensions; pack archives are still planned
- [[Browser Support]]: which browsers can edit folders, browser copies, export as .zip

### Data formats
- [[Stat Sheet Format]]
- [[Initiative Format]]
- [[Party Format]]
- [[Random Tables Format]]: deprecated, use a card index
- [[Spell List Format]]: spell list files, one card per spell (deprecated, no longer offered when creating files)
- [[Card Index Format]]: card index files, one list of cards of any kind (tables, spells, features, items, stat sheets)
- [[Item Format]]: item files, one item with notes that stat sheets and card indexes can link to

### User interface
- [[Window Layout]]
- [[Phone Layout]]: one tab and floating buttons on small screens
- [[Canvas and Tiles]]
- [[Stat Sheet View]]
- [[Popup]]
- [[Initiative View]]
- [[Party View]]: a group of stat sheets with their resources and group rests
- [[Random Tables View]]: roll tables rolled with 1d*n* or a die of their own
- [[Drag and Drop]]: Ctrl / Cmd while dropping copies instead of moving
- [[Spell List View]]: spell list, one card per spell, mirroring the random tables (existing files only)
- [[Card Index View]]: card index, cards of any kind with drag and drop, library and links, mirroring the spell list and random tables
- [[Item View]]: item file, one item that sheets and card indexes follow
- [[Feature Links]]: linking features to the feature libraries and to feature cards, with update options
- [[Drag and Drop]]: what a drag carries, what files and sections take, hover frames, public content (SRD) following the dragging setting
- [[Library Links]]: what linked features, items and spells share: name links, library links in markdown (`[[library:Name]]`) and the maximised library card, same-name links, fallback to the library, decoupling, saving links, long descriptions
- [[Item Fields]]: optional damage, armor class, range, rarity, cost, weight and tags of an item
- [[Item Links]]: linking items to the item libraries and to item cards of a card index, with update options
- [[Spell Links]]: linking spells to the campaign library and to spell list, with update options
- [[Markdown Fields]]: description texts (features, spells, library, SRD text) stored as markdown strings, shown rendered and edited in the live editor
- [[Text View]]: markdown notes in a live-preview editor (CodeMirror), with `[[wikilinks]]` by file name, links from the campaign folder
- [[Status Effect Durations]]: rounds left of status effects on sheets, parties and initiatives
- [[Dice Roller]]
- [[Library]]: re-usable features, spells, stat sheets and random tables, campaign and global
- [[SRD Import]]: search the D&D 5e SRD API (2014 and 2024) and import feats, class features, invocations, spells, equipment, magic items and creatures
- [[Settings]]
- [[Command Palette]]
- [[Backlinks]]: the files that link to the active document, in a right sidebar
- [[Visual Style]]
- [[Icons]]

### Conventions
- [[Documentation Guidelines]]

## Status

Phases 0 to 7 of the roadmap are complete (only switching on GitHub Pages is left to the repository owner): tooling and CI, the styled app shell, campaign folders with a working file tree (create, rename, move, delete, autosave, outside changes), a canvas of split tiles with tabs whose layout is saved per campaign, the [[Stat Sheet View]] with edit and view modes and portraits, the [[Dice Roller]] with typed notation, mixed dice of any size, keep highest/lowest, a per-campaign common rolls panel, a natural 20 effect (and a quiet natural 1) and a roll history that survives reloads, and the [[Initiative View]] with turn and round tracking, initiative rolls, damage and healing, and stat sheets that stay in sync, plus PNG app icons, verified offline use, update prompts, an install button and a deployment workflow ([[PWA and Release]]), and a portable desktop app ([[Desktop App]]). Pages mark unimplemented parts with `Status: planned`.
