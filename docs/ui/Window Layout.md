---
tags: [ui]
---
# Window Layout

Back to [[index]] · Code: `src/App.tsx`, `src/app/layout/`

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

- **Top**: expand/collapse the sidebar.
- **Bottom**: theme toggle (temporary, until the settings view exists) and the **settings** button (Status: planned).

## Sidebar

`Sidebar.tsx` + `features/campaign/FileTree.tsx`.

- Shows the [[Campaign Vault|campaign]] file tree with expandable directories; file names without extension.
- Header buttons add a **folder** or **file** to the current folder (Status: planned).
- Currently renders a demo tree.

## Canvas

`Canvas.tsx`, the main area to the right. Holds tiles with tabs; see [[Canvas and Tiles]]. Currently shows a single welcome tile.

## Related
- [[Visual Style]]
