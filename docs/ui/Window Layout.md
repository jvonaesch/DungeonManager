---
tags: [ui]
---
# Window Layout

Back to [[index]] · Code: `src/App.tsx`, `src/app/layout/`, `src/app/uiStore.ts`

```text
┌──┬──────────────┬──────────────────────────────────────┐
│T │ Sidebar      │ Canvas                               │
│o │ [+dir][+file]│ ┌─────────────┬────────────────────┐ │
│o │ ▸ characters │ │ Tile: tabs  │ Tile: tabs         │ │
│l │ ▾ encounters │ │             │                    │ │
│b │   goblins    │ │             │                    │ │
│a │              │ └─────────────┴────────────────────┘ │
│r │              │                                      │
└──┴──────────────┴──────────────────────────────────────┘
```

## Toolbar

`Toolbar.tsx`, the narrow bar on the far left.

- **Top**: expand/collapse the sidebar (`sidebar-collapse` / `sidebar-expand` [[Icons|icons]]).
- **Bottom**: the **settings** button, which opens the [[Settings]] dialog.

## Sidebar

`Sidebar.tsx` + `features/campaign/FileTree.tsx`.

- Shows the [[Campaign Vault|campaign]] file tree with expandable directories; file names without extension. Open folders show a rotated chevron and an indent guide.
- Header buttons add a **folder** or **file** to the current folder (Status: planned, Phase 2).
- Currently renders a demo tree.
- Whether the sidebar is open is saved between sessions.

## Canvas

`Canvas.tsx`, the main area to the right. Holds tiles with tabs; see [[Canvas and Tiles]]. Currently shows a single welcome tile.

## UI state

`src/app/uiStore.ts` is a zustand store for window state: `sidebarOpen` (saved in `localStorage` under `dm-ui`) and `settingsOpen` (not saved). User preferences live in the separate settings store, see [[Settings#State and persistence]].

## Related
- [[Visual Style]]
- [[Settings]]
