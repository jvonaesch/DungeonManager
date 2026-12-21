---
tags: [ui]
---
# Canvas and Tiles

Back to [[index]] · Part of [[Window Layout#Canvas]] · Code: `src/app/layout/Canvas.tsx`, `src/features/workspace/`

Like VS Code or Obsidian, the canvas can be split into several **tiles**; each tile holds **tabs**, each tab shows one file. It is built on **dockview** (`dockview-react`), themed with our tokens (`.dockview-theme-dm` in `global.css`).

## Opening files

- Clicking a file in the [[Window Layout#Sidebar|sidebar]] focuses its tab if it is already open; otherwise the file **replaces the active tab** of the active tile (it does not add a tab). A new tab only opens on a deliberate action:
  - the **+ button** after the last tab of a tile (`NewTabButton.tsx`, an element of the tab bar of its own, not part of a tab: dockview's left actions slot, moved behind the tabs with CSS `order`; visible while the tab bar is hovered, always in high contrast; vertically centred on the tab contents) adds an empty tab that the next opened file fills;
  - context menu → *Open in new tab* (also *Open N files*: the first replaces, the others get tabs);
  - **Ctrl+Shift + click** (or double click) on a file, always. Settings → *Always open files in a new tab* ([[Settings]], off by default) makes every plain click open a new tab too.
  - **Ctrl/Cmd + click** (without Shift) opens a new tab **in the background**: it is added right of the active tab (several in a row line up in the order they were opened) and the current tab stays selected; a file that is open already is left alone. It works where Ctrl+Shift+click opens and focuses a tab and Ctrl has no other meaning: embeds, links in the text (editor, table cells and rendered text), stat sheet links of initiative and party, file links in tables. In the sidebar Ctrl/Cmd already toggles the selection, so there Ctrl+Shift+click still opens and focuses. In the text editor Ctrl/Cmd+click on a link (wiki, markdown, in table cells) opens the background tab too; a plain click on a link the cursor is not in still follows it (replace, or new tab by the rules above).
  - Links inside views (party members, initiative sheets, table links, newly created files from a view) still open as new tabs so the view stays open. Empty tabs are not saved in the layout.
- Context menu → *Open to the right* opens it in a new tile beside the active one.
- Each tab renders a [[Documents#Document panel|document panel]]; the view depends on the file's `type` ([[Data Files]]).
- With no tabs open, the canvas shows the welcome screen (or the [[Campaign Vault#Opening a campaign|campaign picker]] when no campaign is open).

- **Where a new tab goes:** directly to the **right of the tile's active tab** (not at the end), for every way of adding one: the + button, *Open in new tab*, Ctrl+Shift + click, and links, embeds and views that open new tabs. A file that replaces the active tab keeps its place. A tab opened in another tile goes right of that tile's active tab. Tab history ([[#Tab history]]) restores tabs at their recorded position.

## Tabs

`Tab.tsx`, our own tab component:

- **Both top corners rounded**, a mana-coloured top line on the active tab of the active tile.
- **Closeable**: × button (visible on the active and hovered tab, always in high contrast), or middle click.
- A dot replaces the × while the file has unsaved changes; hovering shows the × again.
- Stat sheets, parties and party member cards dropped on the tab of an initiative or party are added to it ([[Initiative View#Adding participants]]). On the tab of a card index any file becomes a card (stat cards for stat sheets, item cards for item files, file cards otherwise), the same as dropping it on the open index.
- Drag tabs to reorder them, into another tile, or onto a tile edge to create a new split (dockview).
- A tab **opens on click**, not when a drag starts on it: dockview activates tabs on pointer down, so `Tab.tsx` marks that event as handled for dockview (its `defaultPrevented` reads true; the browser still starts the drag) and activates the tab on click. Dragging an inactive tab onto a table card or a sidebar row therefore leaves the current tab open. Shift + drag still pulls a tab out as a floating tile.

## Tab history

`TabHistoryButtons.tsx` puts **back and forward arrows** at the top left of every tile's tab bar (dockview's prefix actions slot; hidden on the [[Phone Layout|phone]], which has one tab). They undo and redo tab actions in that tile, like the history of a browser tab. Logic in `tabHistory.ts`:

- Every tile has its own history of steps; a step is the tile's list of tabs (files, empty tabs) and which one is active.
- **Steps are recorded** when a tab is opened (also from the + button), when a file **replaces** the active tab (opening + closing in one go count as a single step) and when a tab is closed. Tabs moved in from or out to another tile count as a change in both tiles.
- **Closed tabs** are brought back by *Back* (and closed again by *Forward*) as fresh tabs: the file, not its per-tab view state such as edit mode. Unsaved changes of a closed tab follow the usual close behaviour.
- **Reordering tabs and switching the active tab are not steps of their own**: they update the current step and are folded into the next one, so an arrow never just reshuffles. Because the selected tab is kept up to date in the current step, *Back* re-selects the tab that was selected before the action (e.g. the tab you opened a new one next to), and *Forward* the tab that was selected after it.
- A new action after going back drops the forward steps, like in a browser. Files that were deleted or moved in the meantime are skipped.
- A history starts empty when a layout is loaded (campaign opened, back from the phone layout) and is not saved. A new tile starts with its first tab.
- The arrows are disabled when there is nothing to go back or forward to. They are separate from the document undo (Ctrl+Z, [[Documents]]), which only touches a file's content.

## Tile menu

`TileMenu.tsx`, the ⋯ button in each tile's top-right corner (in the top right tile, while the right sidebar is hidden, the button that shows it sits left of it, see [[Backlinks#Opening]]):

| Item | Effect |
| --- | --- |
| Undo (Ctrl+Z) / Redo (Ctrl+Y) | Undoes or redoes the last change of the active file, see [[Documents#Undo and redo]]; greyed out when there is nothing to undo or redo |
| Split right / Split down | Opens the active file again in a new tile next to this one |
| Show JSON source / Show sheet / Show initiative / Show party / Show tables | Stat sheets, initiative, party and tables files: switches the active tab between the [[Stat Sheet View]], [[Initiative View]], [[Party View]] or [[Random Tables View]] and the raw file. Only while Settings → *Show JSON data options* is on ([[Settings]]) |
| Close other tabs | Keeps only the active tab |
| Close tile | Closes the tile and its tabs |

When the active tab is a stat sheet, initiative, party, tables or text file in a writable campaign, the **Edit/View toggle** ([[Stat Sheet View#Modes]], [[Initiative View#Modes]]) sits left of the ⋯ button. In the [[Phone Layout]] there is no tab bar: the ⋯ button floats in the top-right corner, and the toggle is an item at the top of its menu.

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
