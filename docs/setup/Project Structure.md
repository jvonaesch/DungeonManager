---
tags: [setup]
---
# Project Structure

Back to [[index]].

```text
DungeonManager/
├── README.md               Short intro and quick start
├── project.md              Product specification (what we build)
├── todo.md                 Phased roadmap
├── CLAUDE.md               Working rules for AI assistants (docs must stay in sync)
├── .github/workflows/      checks (test.yml, called by CI and the others), voluntary tests, GitHub Pages deploy (stable site plus `/latest/`, both from `main`), desktop packages, Android APK, releases
├── .vscode/                Recommended editor extensions
├── eslint.config.js        ESLint flat config
├── .prettierrc.json        Prettier settings (+ .prettierignore)
├── index.html              Vite entry HTML
├── package.json            Scripts and dependencies
├── tsconfig.json           TypeScript config (strict)
├── vite.config.ts          Vite, PWA and Vitest config
├── public/                 Static assets copied as-is (favicon, PWA icons in icons/)
├── scripts/                Maintenance scripts (generate-icons.mjs, package-desktop.mjs, update-manifest.mjs, generate-update-key.mjs, test-report.mjs)
├── desktop/                Electron main process, icons and install scripts (installer/) of the desktop app
├── android/                Capacitor Android project of the Android app, with the folder plugin (CampaignFolderPlugin.java)
├── capacitor.config.json   App id and name of the Android app
├── release/                Desktop packages (generated, git-ignored)
├── src/
│   ├── main.tsx            React entry point, loads global styles
│   ├── App.tsx             Root component: Toolbar + Sidebar + Canvas + Settings
│   ├── app/
│   │   ├── layout/         Window shell: Toolbar, Sidebar, Canvas, PhoneBar and the phone breakpoint
│   │   ├── menu/           Shared popup menu (context menus etc.)
│   │   ├── dialogs/        Confirmation dialog
│   │   └── uiStore.ts      Window state (sidebar open, settings dialog, phone layout, files popup)
│   ├── features/           One folder per domain
│   │   ├── campaign/       Campaign vault: storage (fs/), recent list, example, browser copies, .zip export, file tree
│   │   ├── documents/      Open files: loading, validation, autosave, Ctrl+S, undo/redo
│   │   ├── workspace/      Tiles and tabs (dockview), layout saving
│   │   ├── stat-sheet/     Stat Sheet view and helpers
│   │   ├── library/        Feature and spell libraries (campaign and global) and the library dialog
│   │   ├── srd/            D&D 5e SRD API (dnd5eapi.co) and Open5e clients, the SRD search panel with its sources, equipment and creature dialogs
│   │   ├── initiative/     Initiative view and helpers
│   │   ├── party/          Party view: member resources, group rests
│   │   ├── tables/         Random tables view: roll tables rolled with 1dn
│   │   ├── commands/       Command registry, command palette (Ctrl+P) with its modes, recent items and printing a stat sheet
│   │   ├── dice/           Dice rolling and popup
│   │   └── settings/       Settings dialog, settings store, theme/motion/contrast preferences
│   ├── icons/              Own SVG icon set and <Icon> component
│   ├── types/              zod schemas and types of the JSON data files
│   ├── test/               Test setup (jest-dom matchers)
│   └── styles/             theme.css (tokens), global.css (layout, components), dice-roller.css, stat-sheet.css, print.css, command-palette.css, initiative.css, phone.css
├── examples/
│   └── example-campaign/   Sample campaign (goblin dungeon crawl): JSON data files and markdown lore
└── docs/                   This Obsidian vault
```

## Conventions

- **`app/`** holds the window shell that is always visible ([[Window Layout]]).
- **`features/<domain>/`** holds everything for one domain: components (`PascalCase.tsx`), logic (`camelCase.ts`), tests next to the code (`*.test.ts`, `*.test.tsx`, see [[Tooling#Tests]]). Features may import from `types/` and from each other's public helpers, but not from `app/`.
- **`types/`** mirrors the data formats: one file per data file type, see [[Data Files]], [[Stat Sheet Format]], [[Initiative Format]].
- Each source file starts with a comment naming the docs page that describes it, so code and docs stay connected.
- File names in one folder must differ by more than letter case (e.g. not `FileTree.tsx` next to `fileTree.ts`). Windows and macOS file systems ignore case, so imports would resolve to the wrong file.

## Where each feature is documented

| Folder | Docs |
| --- | --- |
| `src/app/layout` | [[Window Layout]], [[Phone Layout]], [[Canvas and Tiles]] |
| `src/features/campaign` | [[Campaign Vault]] |
| `src/features/documents` | [[Documents]] |
| `src/features/workspace` | [[Canvas and Tiles]] |
| `src/app/menu`, `src/app/dialogs` | [[Window Layout#Menus and dialogs]] |
| `src/features/stat-sheet` | [[Stat Sheet View]], [[Stat Sheet Format]] |
| `src/features/initiative` | [[Initiative View]], [[Initiative Format]] |
| `src/features/dice` | [[Dice Roller]] |
| `src/features/commands` | [[Command Palette]] |
| `src/features/text` | [[Text View]] |
| `src/features/cards` | [[Card Index View]], [[Card Index Format]] |
| `src/features/items` | [[Item Links]], [[Item View]], [[Item Format]] |
| `src/features/settings` | [[Settings]], [[Visual Style]] |
| `src/app/uiStore.ts` | [[Window Layout#UI state]] |
| `src/app/pwa` | [[PWA and Release]], [[Desktop App]] (`desktop.ts`) |
| `src/app/preview` | [[PWA and Release#Latest preview]] (branch and commit label) |
| `desktop/`, `scripts/package-desktop.mjs` | [[Desktop App]] |
| `android/`, `capacitor.config.json`, `src/app/pwa/native.ts` | [[Android App]] |
| `src/app/pwa` | [[PWA and Release]]; `apkUpdate.ts`, `ApkUpdateNotice.tsx`: [[Auto Updates]] |
| `desktop/updater.cjs`, `scripts/update-manifest.mjs`, `scripts/generate-update-key.mjs` | [[Auto Updates]] |
| `public/icons`, `scripts/generate-icons.mjs`, `.github/workflows/deploy.yml` | [[PWA and Release]] |
| `src/icons` | [[Icons]] |
| `src/types` | [[Data Files]] |
| `src/styles` | [[Visual Style]]; `dice-roller.css`: [[Dice Roller]]; `stat-sheet.css`: [[Stat Sheet View]]; `initiative.css`: [[Initiative View]]; `phone.css`: [[Phone Layout]] |

## Related
- [[Tooling]]
- [[Getting Started]]
- [[Tech Stack]]
