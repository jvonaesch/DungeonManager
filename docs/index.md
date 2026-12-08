---
tags: [index]
---
# Dungeon Manager Docs

Welcome to the documentation of **Dungeon Manager**, a D&D companion web app (website + PWA) built with React. This folder is an [Obsidian](https://obsidian.md) vault: open `docs/` as a vault to browse the linked pages and the graph view.

> [!info] Where things live
> - **What** we build: `project.md` (repository root), the product specification.
> - **When** we build it: `todo.md` (repository root), the phased roadmap.
> - **How** it works: this vault.

## Project setup at a glance

| Topic | Summary | Details |
| --- | --- | --- |
| Tech stack | React 19 + TypeScript, bundled with Vite. PWA support planned. | [[Tech Stack]] |
| Running it | `npm install`, then `npm run dev` (Node ≥ 22.12). | [[Getting Started]] |
| Repository layout | `src/` app code split into `app/` (shell), `features/` (one folder per domain) and `types/` (data schemas); `docs/` this vault; `examples/` a sample campaign. | [[Project Structure]] |
| User data | Each campaign is a folder on the user's device with JSON data files, like an Obsidian vault. | [[Campaign Vault]] · [[Data Files]] |
| UI | Toolbar, collapsible sidebar with file tree, and a canvas of tiles with tabs. | [[Window Layout]] · [[Canvas and Tiles]] |
| Look & feel | Flat "mana" buttons, slate dark mode, parchment light mode. | [[Visual Style]] |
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
- [[Tech Stack]]: chosen and proposed frameworks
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
- [[Visual Style]]

### Conventions
- [[Documentation Guidelines]]

## Status

The project is in **Phase 0/1** of the roadmap: the app shell renders with placeholder content, and the data types and example campaign exist. Pages mark unimplemented parts with `Status: planned`.
