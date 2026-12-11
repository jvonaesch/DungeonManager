---
tags: [ui]
---
# Canvas and Tiles

Back to [[index]] · Part of [[Window Layout#Canvas]] · Code: `src/app/layout/Canvas.tsx`, `src/features/workspace/`

Like VS Code or Obsidian, the canvas can be split into several **tiles**; each tile holds **tabs**, each tab shows one file. It is built on **dockview** (`dockview-react`), themed with our tokens (`.dockview-theme-dm` in `global.css`).

## Opening files

- Clicking a file in the [[Window Layout#Sidebar|sidebar]] opens it in the active tile, or focuses its tab if it is already open.
- Context menu → *Open to the right* opens it in a new tile beside the active one.
- Each tab renders a [[Documents#Document panel|document panel]]; the view depends on the file's `type` ([[Data Files]]).
- With no tabs open, the canvas shows the welcome screen (or the [[Campaign Vault#Opening a campaign|campaign picker]] when no campaign is open).

## Tabs

`Tab.tsx`, our own tab component:

- **Both top corners rounded**, a mana-coloured top line on the active tab of the active tile.
- **Closeable**: × button (visible on the active and hovered tab, always in high contrast), or middle click.
- A dot replaces the × while the file has unsaved changes; hovering shows the × again.
- Stat sheets, parties and party member cards dropped on the tab of an initiative or party are added to it ([[Initiative View#Adding participants]]).
- Drag tabs to reorder them, into another tile, or onto a tile edge to create a new split (dockview).
- A tab **opens on click**, not when a drag starts on it: dockview activates tabs on pointer down, so `Tab.tsx` marks that event as handled for dockview (its `defaultPrevented` reads true; the browser still starts the drag) and activates the tab on click. Dragging an inactive tab onto a table card or a sidebar row therefore leaves the current tab open. Shift + drag still pulls a tab out as a floating tile.

## Tile menu

`TileMenu.tsx`, the ⋯ button in each tile's top-right corner:

| Item | Effect |
| --- | --- |
| Undo (Ctrl+Z) / Redo (Ctrl+Y) | Undoes or redoes the last change of the active file, see [[Documents#Undo and redo]]; greyed out when there is nothing to undo or redo |
| Split right / Split down | Opens the active file again in a new tile next to this one |
| Show JSON source / Show sheet / Show initiative / Show party / Show tables | Stat sheets, initiative, party and tables files: switches the active tab between the [[Stat Sheet View]], [[Initiative View]], [[Party View]] or [[Random Tables View]] and the raw file. Only while Settings → *Show JSON data options* is on ([[Settings]]) |
| Close other tabs | Keeps only the active tab |
| Close tile | Closes the tile and its tabs |

When the active tab is a stat sheet, initiative, party, tables or markdown text file ([[Text View]]) in a writable campaign, the **Edit/View toggle** ([[Stat Sheet View#Modes]], [[Initiative View#Modes]]) sits left of the ⋯ button. In the [[Phone Layout]] there is no tab bar: the ⋯ button floats in the top-right corner, and the toggle is an item at the top of its menu.

## Scrolling

Only the content of a tab scrolls (`.doc__scroll` inside the `.doc` panel); the tab bar always stays in place. dockview wraps every tile in a `.dv-view` with `overflow: auto`, so anything that sticks out of the panel would make the whole tile, tab bar included, scroll away. Absolutely positioned elements are the usual culprit: they are clipped only by an ancestor that is also their containing block. `.doc` and `.doc__scroll` therefore have `position: relative`, which keeps elements such as the visually hidden `.dice-roller__sr` labels inside them. Keep new panels inside `.doc`, and give any new scroll area `position: relative` too.

## Saving the layout

`workspaceStore.ts` saves the layout (`api.toJSON()`, versioned) 0.8 s after any change:

| Campaign | Saved in |
| --- | --- |
| Folder | `.dungeon-manager/workspace.json` inside the campaign folder |
| Example campaign | `localStorage` (`dm-layout:example`) |
| Read-only snapshot | not saved |

The [[Phone Layout]] shows one tab at a time and never saves the layout (see [[Phone Layout#One tab]]).

Opening the campaign restores the layout; tabs of files that no longer exist are dropped. Renamed or moved files keep their tabs (retitled); deleted files close theirs.

## Related
- [[Window Layout]]
- [[Phone Layout]]
- [[Documents]]
