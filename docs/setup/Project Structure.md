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
├── index.html              Vite entry HTML
├── package.json            Scripts and dependencies
├── tsconfig.json           TypeScript config (strict)
├── vite.config.ts          Vite config
├── public/                 Static assets copied as-is (favicon, later PWA icons)
├── src/
│   ├── main.tsx            React entry point, loads global styles
│   ├── App.tsx             Root component: Toolbar + Sidebar + Canvas
│   ├── app/
│   │   └── layout/         Window shell: Toolbar, Sidebar, Canvas
│   ├── features/           One folder per domain
│   │   ├── campaign/       Campaign vault and file tree
│   │   ├── stat-sheet/     Stat Sheet view and helpers
│   │   ├── initiative/     Initiative view and helpers
│   │   ├── dice/           Dice rolling and popup
│   │   └── settings/       Settings and theme
│   ├── types/              TypeScript types of the JSON data files
│   └── styles/             theme.css (tokens), global.css (layout, components)
├── examples/
│   └── example-campaign/   Sample campaign folder with JSON data files
└── docs/                   This Obsidian vault
```

## Conventions

- **`app/`** holds the window shell that is always visible ([[Window Layout]]).
- **`features/<domain>/`** holds everything for one domain: components (`PascalCase.tsx`), logic (`camelCase.ts`), later tests (`*.test.ts`). Features may import from `types/` and from each other's public helpers, but not from `app/`.
- **`types/`** mirrors the data formats: one file per data file type, see [[Data Files]], [[Stat Sheet Format]], [[Initiative Format]].
- Each source file starts with a comment naming the docs page that describes it, so code and docs stay connected.

## Where each feature is documented

| Folder | Docs |
| --- | --- |
| `src/app/layout` | [[Window Layout]], [[Canvas and Tiles]] |
| `src/features/campaign` | [[Campaign Vault]] |
| `src/features/stat-sheet` | [[Stat Sheet View]], [[Stat Sheet Format]] |
| `src/features/initiative` | [[Initiative View]], [[Initiative Format]] |
| `src/features/dice` | [[Dice Roller]] |
| `src/features/settings` | [[Visual Style]] |
| `src/types` | [[Data Files]] |
| `src/styles` | [[Visual Style]] |

## Related
- [[Getting Started]]
- [[Tech Stack]]
