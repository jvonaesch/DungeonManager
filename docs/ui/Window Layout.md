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

On windows narrower than 700 px the toolbar and the sidebar column are replaced by floating buttons and a sidebar popup, and only one tab is shown: see [[Phone Layout]].

## Toolbar

`Toolbar.tsx`, the narrow bar on the far left.

- **Top**: expand/collapse the sidebar (`sidebar-collapse` / `sidebar-expand` [[Icons|icons]]), then the **Roll dice** button (`d20`), which opens the [[Dice Roller]], and the **Library** button (`book`), which opens the [[Library#Editing the libraries|library editor]]. Below them three **new file** buttons: **New initiative** (`sword`), **New stat sheet** (`user`), **New party** (`users`), **New card index** (`cards`, see [[Card Index View]]), **New item** (`chest`, see [[Item View]]) and **New text** (`text`, a markdown note, see [[Text View]]). Unlike the sidebar's *New file* menu (which asks for the name first and creates nothing if it stays empty), they **create the file right away** in the current folder under a free default name (*New stat sheet*, *New stat sheet 2*, …) and open it in edit mode with the view's own **name field focused and selected** (the title input, see [[Documents#Document titles]]), so typing replaces it. When the name field is left (or Enter is pressed), the file is renamed after the name (a number is added if that name is taken); later name changes leave the file name alone. Code: `createNamed()` and `useNameField()` in `features/documents/namedFiles.ts`. Disabled without a writable campaign. Files can be created from library entries and SRD results in the Library dialog ([[Library#Creating files from entries]]). There are no buttons (and no entries in the sidebar's *New file* menus) for new [[Random Tables View|random tables]] or [[Spell List View|spell list]] files any more: both file types stay fully supported, and a card index holds tables and spells too.
- **Bottom**: an **Install app** button (`download` icon) while the browser offers installing ([[PWA and Release#Install]]), then the **settings** button, which opens the [[Settings]] dialog.

The update / offline notice of the PWA appears in the bottom-right corner of the window ([[PWA and Release#Updates]]).

## Sidebar

`Sidebar.tsx` + `features/campaign/FileTree.tsx`.

- Shows the [[Campaign Vault|campaign]] file tree with expandable directories; file names without extension, each file with the icon of its type (inset from the left so it can't be mistaken for a folder arrow) ([[Icons]], setting *Show file type icons in the file tree*). Open folders show a rotated chevron and an indent guide.
- The tree shows no focus frame: the focused row gets the hover background instead (keyboard navigation still works).
- Image files (portraits) and folders that only contain images are hidden unless *Show images in the file tree* is on in [[Settings]] (`hideImages()` in `features/campaign/treeFilter.ts`). Opening an image shows a preview.
- With no campaign open it shows the [[Campaign Vault#Opening a campaign|campaign picker]].
- The **campaign name** in the header opens a menu: reload from disk, reset example campaign, close campaign.
- Header buttons add a **folder** or a **file** (menu: Stat Sheet, Initiative, Party, Tables or Text) to the current folder.
- Click a folder to expand it, click a file to open it in a tab. Keyboard: arrows expand/collapse, Enter opens, F2 renames, Delete deletes.
- Right-click opens a context menu (open, open to the right, rename, delete). On a folder it starts with a **New file** submenu (the same entries as the header's *New file* menu: Stat Sheet, Initiative, Party, Card Index, Item, Text), an **Add from library** submenu ([[#Add from library]]) and **New folder**, which stay at the top level.
- Right-click on **empty space** of the tree (below the rows, beside them) falls back to the root folder: *New file* submenu, *Add from library* submenu, *New folder* and *Paste* (`rootMenu()` in `actions.ts`), so adding to the top level is always possible.
- **Deleting** (context menu *Delete* / *Delete N items*, or the Delete key) asks no confirmation: it can be undone instead. While the sidebar has the focus (it keeps it after a deletion), `Ctrl+Z` brings back the files and folders of the last deletion (folders with everything in them, hidden files too, and the unsaved text of files that were open) and selects them; `Ctrl+Y` or `Ctrl+Shift+Z` deletes them again. Links that the deletion removed from other files ([[Documents#Renames and deletions]]) are put back, unless that file was edited since. The last 20 deletions are kept, in memory only, for the open campaign (a reload or another campaign starts fresh). With the focus anywhere else, `Ctrl+Z` still undoes edits of the focused tab ([[Documents#Undo and redo]]). Logic in `deleteHistory.ts` (`deletePaths()`, `undoDelete()`, `redoDelete()`), links in `references.ts` (`snapshotLinks()`, `restoreLinks()`).
- **Copy, cut and paste**: `Ctrl/Cmd+C` copies the selected items (the whole selection, folders with everything inside, hidden files too), `Ctrl/Cmd+X` cuts them, `Ctrl/Cmd+V` pastes into the selected folder, or next to the selected file (its parent folder). The context menus have the same *Cut*, *Copy* and *Paste* entries (*Paste* is greyed out while nothing was copied; right-clicking a folder pastes into it). A copy keeps its name, or becomes "name copy", "name copy 2", … if the name is taken (compared ignoring case, for Windows); cut items are moved instead. A folder is never pasted into itself. The clipboard holds paths in memory only. Works with every storage backend, as it only uses `readBlob`/`writeBlob`. Logic in `copyPaste.ts` (`copyItems()`, `cutItems()`, `pasteItems()`, `uniqueName()`).
- **Dropping into the tree and onto files**: a [[Library#Dragging entries|library entry]] that is a file (item, stat sheet) dropped on a folder or the empty space creates that file there; dropped on a file row that can't hold it, it creates the file in that file's folder. Features, items, spells and tables (from the library or from another file; copied) dropped on the row of a file that can hold them add them to it: card indexes take all four, stat sheets features, items and spells, spell lists spells, tables files tables. Stat sheets, parties and members go onto initiative, party and card index rows as before; a library stat sheet asks first whether to create a file or add it ad hoc. The same works on the file's tab header (`takesDrops()` in `dropIntoFile.ts`).
- **Selecting several items**: Ctrl+click (Cmd+click on macOS) adds an item to the selection or takes it out; Shift+click selects every shown row from the last clicked item to this one. Neither opens anything. A plain click (or Escape) goes back to one item. **From the keyboard:** ArrowUp / ArrowDown move to the next or previous shown row (and select it, without opening anything), Shift+ArrowUp / ArrowDown extend the selection from its anchor, and Ctrl/Cmd+A selects every shown row. **Middle click** on a file opens it in a new tab in the background (nothing happens on a folder). Rows are not text-selectable and take no focus frame, so Shift+click leaves no blue selection behind. Dragging any selected item drags the whole selection: onto a folder it moves them all (items inside a selected folder go along with it), onto an Initiative or Party view it adds every stat sheet and party in it (other files are skipped with a message). Right-clicking a selected item shows a menu for the selection (*Open N files*, *Delete N items*), and the Delete key deletes the whole selection after one confirmation. Logic in `selection.ts` (`visiblePaths()`, `rangeBetween()`, `neighbour()`, `topLevel()`); drag data is `DRAG_TYPE` plus `DRAG_PATHS_TYPE` (JSON list), read with `draggedPaths()` in `actions.ts`.
- New and renamed items get an inline name field (Enter confirms, Escape cancels).
- Notices explain read-only snapshots and the example campaign; errors appear in a box that hides itself after 8 s.
- Whether the sidebar is open is saved between sessions.

All operations are described in [[Campaign Vault#File operations]].

## Canvas

`Canvas.tsx`, the main area to the right. Holds tiles with closeable tabs; see [[Canvas and Tiles]].

## Right sidebar

`RightSidebar.tsx`, right of the canvas (desktop only): the [[Backlinks]] of the active document. While hidden, its show button sits in the top right tile's header between the Edit/View toggle and the ⋯ menu; once shown, its hide button is in the sidebar's header.

## Dragging

While anything is dragged (files, cards, rows, dice damage), holding it within about 48 px of the edge of a scrollable area (a tile, the sidebar, a list) scrolls that area that way, faster the closer to the edge (`useDragScroll` in `app/layout/dragScroll.ts`, mounted once in `App.tsx`). The innermost area that can still scroll that way wins, so a list at its end hands over to the tile around it.

## Menus and dialogs

- `src/app/menu/`: one shared popup menu (`openMenu(at, items)`), used for context menus, the new-file menu, the campaign menu and the tile menu. `openMenu(button, items, label, { above: true })` opens it as a drop-up above the button, right-aligned to it (the rest menu of the [[Phone Layout#Tab buttons]]). Arrow keys move, Enter picks, Escape or a click outside closes.
- Edit popups (`src/app/dialogs/Popup.tsx`) can use their name field as the title (`titleField`): it is set in the size of a file title (`1.6rem`, like every popup title, so enlarged cards and library entries read the same) and carries `autoComplete="off"` plus password-manager ignore hints, so browsers do not offer address autofill there. The library search, source and spell fields are marked `autoComplete="off"` too.
  - **Submenus**: an entry with `submenu: MenuEntry[]` (type `MenuSubmenu`, check with `isSubmenu()`) shows a `chevron-right` and opens its entries in a second menu beside the main one (to the right, or to the left when there is no room). It opens on hover (moving to another entry closes it), on click or tap, and with ArrowRight or Enter, which move the focus into it; ArrowLeft or Escape go back to the entry. One level only. Every context menu groups its new-file options this way: the sidebar folder menu's *New file* entry and a table entry's *New file for entry* ([[Tables View#Creating a file for an entry]]); *New folder* stays at the top level.
- **Document menu** (`documentMenu.ts`): a right-click in a document tab that no card, row or the text editor answers with its own menu opens a menu with *Command palette (Ctrl+P)* and *Show backlinks* ([[Backlinks]]). Text fields keep the browser's own menu (copy, paste, spelling).
- `src/app/dialogs/`: `confirm()` shows an in-app confirmation dialog and returns a promise (used before deleting, and to end the concentration of a downed character in the [[Initiative View]]). The confirm button is the default action and has the focus, so Enter confirms (also for deletions, e.g. [[Library]] entries, and right after a file picker, e.g. importing an extension: when the window gets its focus back, the dialog takes it again) and Escape cancels; `cancelLabel` renames *Cancel* where it reads better (e.g. *Keep it* after [[Browser Support#Save as]]); `choose()` adds a third *dismiss* button (and Escape) that answers `null` to back out of the whole action; `defaultCancel` makes the cancel button the focused default instead, for questions with two real answers (the proficiency question of [[Stat Sheet View#Attacks from items]]).

## Floating panels

`src/app/floating/FloatingPanel.tsx` shows content in a `position: fixed` panel anchored to an element (used by the spell list, feature list and resources of the [[Initiative View#Button bar]] and [[Party View]] cards on desktop). `placePanel()` (pure, tested) puts it below the anchor, left-aligned and clamped to the window, with an 8 px margin; if it does not fit below it flips above, and if it fits on neither side it takes the larger side and **scrolls** inside it. It follows the anchor on scrolling, resizing and when its content grows. Menus ([[#Menus and dialogs]]) were already clamped into the window.

## UI state

`src/app/uiStore.ts` is a zustand store for window state: `sidebarOpen` and `rightbarOpen` (the [[#Right sidebar]]; both saved in `localStorage` under `dm-ui`), `settingsOpen`, and for the [[Phone Layout]] `phone` (whether the window is phone-sized) and `filesOpen` (the sidebar popup). User preferences live in the separate settings store, see [[Settings#State and persistence]].

## Related
- [[Library]]
- [[Visual Style]]
- [[Settings]]
- [[Phone Layout]]
- [[Mobile Rollout]]

## Add from library

A group of four entries that create a file from existing content (`addFromLibraryMenu()` in `features/campaign/actions.ts`):

- **Item from library…** opens the [[Library]] dialog on the Items library and creates an [[Item View|item file]] from the pick (name asked first).
- **Stat Sheet from library…** opens the library dialog on stat sheets.
- There are no separate *from SRD* entries: both popups have the **Search the SRD** switch, whose results are picked with *Use this item* / *Use this creature* ([[SRD Import#Equipment]], [[SRD Import#Creatures]]).

The library pickers open on the saved entries with **this campaign's library first** (the global one second). Where it is: a submenu (`book` icon) at the end of the sidebar header's *New file* menu, next to *New file* in the folder and root context menus (menus nest one level only). (The toolbar has no such button any more: its Library button does the same, see [[Library#Creating files from entries]].) It replaces the former *New Stat Sheet from library…* and *from SRD…* entries.


## Long press on iPhone and iPad

Safari on iOS sends no `contextmenu` event for a long press. `src/app/longPress.ts` turns a still touch held for half a second into one, so every right-click menu above also opens by touch there. Text fields and the text editor keep the system's own long-press behaviour. Back to [[index]].
