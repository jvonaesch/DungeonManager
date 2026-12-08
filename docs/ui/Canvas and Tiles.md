---
tags: [ui]
status: planned
---
# Canvas and Tiles

Back to [[index]] · Part of [[Window Layout#Canvas]] · Code: `src/app/layout/Canvas.tsx`

Similar to VS Code or Obsidian, the canvas can be split into several **tiles**. Each tile contains **tabs**; each tab shows one opened file.

## Behaviour (planned)

- Clicking a file in the [[Window Layout#Sidebar|sidebar]] opens it as a tab in the active tile.
- The view is chosen by the file's `type` ([[Data Files]]): [[Stat Sheet View]] or [[Initiative View]].
- Tiles can be split horizontally/vertically and resized; tabs can be dragged between tiles.
- Each tile has a **controls dropdown** in its top-right corner (split, close, …). Views may add their own controls next to it, e.g. the edit/view toggle of the [[Stat Sheet View]].
- The layout is saved per campaign.

A layout library is proposed in [[Tech Stack#Proposed, awaiting approval]].
