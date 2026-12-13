---
tags: [ui]
---
# Random Tables View

Back to [[index]] · Shows a [[Random Tables Format|Tables]] file · Code: `src/features/tables/` (`TablesView.tsx`, `tableEdits.ts`) · Styles: `src/styles/tables.css`

The tab view of random tables files (labelled *Random Tables* everywhere in the app; existing files keep working, but the toolbar and the new-file menus no longer offer to create new ones, a [[Card Index View|card index]] holds tables too): roll tables as cards, laid out in **columns** (CSS `column-width: 300px`, no uneven gaps between cards of different height, shared with the [[Spell List View]]). Create a file with the toolbar's **New random tables** button (`table` icon, [[Window Layout#Toolbar]]), which creates *New random tables.json* in the current folder and focuses its name, or with **New Random Tables** in the sidebar's new-file menu.

```text
┌────────────────────────────────────────────────────────────────┐
│ Random Tables                                                   │
│ 2 tables                                                        │
├───────────────────────────────┬────────────────────────────────┤
│ Weather on the road [⬢ 1d6] … │ Tavern rumours     [⬢ 1d4]  … │
│ Rolled 3                Clear │  1  The miller's daughter …    │
│  1  Clear skies …             │  2  Goblins have been …        │
│  2  Light drizzle …           │  3  A travelling priest …      │
│▌ 3  Thick morning fog …       │  4  The ferryman …             │
│  4  Strong winds …            │                                │
└───────────────────────────────┴────────────────────────────────┘
                         [+ Add table]
```

A table in edit mode, with its die and the plus that shows on the edge between two rows while hovering it:

```text
┌───────────────────────────────┐
│ [Weather               ]   … │
│ Die [2d6 ] (!) [Roll again ▾] │
│  2  Clear skies …           × │
│ ─────────────(+)───────────── │
│  3  Light drizzle …         × │
│  4  Thick morning fog …     × │
└───────────────────────────────┘
```

## Rolling

The die button in a table's head (outside edit mode) shows the table's die: **1d*n*** by default, where *n* is the number of rows, or the table's own die ([[#Dice]]). A table can also be linked from texts by name (`[[Tables doc#Table name]]`) or shown with a roll button inside a text (`![[Tables doc#Table name]]`), see [[Text View#Embeds]]. It has no border: like the stat frames of the [[Initiative View]] it sits on the slightly darker `--color-surface` background, and is compact. Pressing it opens the [[Dice Roller]] with that die, titled *File · Table*. When the result is revealed, the card shows **Rolled *k*** (with *Clear*) and the row numbered *k* is **highlighted** with a mana background and a bar on its left edge. Rerolling in the popup moves the highlight. Tables with fewer than two rows can't be rolled with the default die (the smallest die is a d2); with a die of their own one row is enough.

**Rows look like table rows, not buttons**: square corners and the same background as the card (or the page, in an inline table); only the rolled row, a row being edited and the drop targets are tinted. A single table inlined in a text has only a subtle thin frame ([[Text View#Embeds]]). Embedded tables are not indented by the text's list padding, so title and row lines align.

The rows are numbered from the **lowest possible roll**: 1 for 1d*n*, 2 for 2d6, 3 for 1d8+2 or 4d6kh3. A total without a row (e.g. 11 on 2d6 with only eight rows, or after adding a modifier in the popup) is **rolled again** in the popup by default; after 20 misses in a row, or when the popup was closed while it was still shuffling, it lands on the nearest row instead and the card says which (*Rolled 14 (row 9)*). A table can be set to always take the nearest row ([[#Dice]]).

The last roll is kept per open tab and is not saved. Adding, moving or removing rows of a table, or changing its die, clears its highlight, since the numbers change.

## Dice

In edit mode the **roll button turns into an input** in the same place, with the same frame (`DieField` in `TablesView.tsx`, logic in `tableDice.ts`):

- **Die**: any dice notation the [[Dice Roller#Notation|dice roller]] reads, e.g. `2d6`, `1d100`, `1d8+2`, `4d6kh3`. Empty (placeholder *1d*n**) means one side per row, which follows the row count. Unreadable notation is marked as invalid (its error is the field's tooltip) and not saved.
- **(!)**: a small warning icon next to it, **only in edit mode**, when the die and the rows don't match. Its tooltip says how: *2d6 rolls 2–12, but the rows only go to 9: rolls of 10–12 are rolled again* (or *land on the last row*), or *1d4 rolls 1–4: rows 5–6 can never be rolled*. Clicking it opens a menu with what a roll without a row does: **Roll again** (default) or **Take the nearest row**. View mode shows no warning.

Stored as `dice` and `outOfRange` on the table ([[Random Tables Format#Table]]).

## Editing a table

**View and edit mode look almost the same.** The visual differences are that the roll button becomes the die input ([[#Dice]]), that the plus shows when hovering an edge ([[#Adding rows]]) and that rows get a remove ×. Everything else works in both modes:

- **Click to edit**: in a writable campaign, clicking a **table name** or the **text of a row** turns it into an input in its place, with the caret where it was clicked (`TitleField` with `as`, the same as renaming a document, [[Documents#Document titles]]). Tab opens it too. Enter or leaving the field ends editing, Escape restores the text it had before; every change goes into the file at once (autosave, undo). The name or row isn't draggable while it is edited, so text can be selected with the mouse. In edit mode **Enter** in a row also adds a new row right below it and starts typing there, so a whole table can be typed in one go; Enter in the name of an empty table adds its first row.
- **Entries that stand for a file** look like links: in view mode a click on the link text opens the file and a click on the **space to the right of it** edits the label; in edit mode a click anywhere on the label edits it.
- **Long text keeps its lines**: an edited name or row is a text area that wraps exactly like the text, so nothing re-flows when editing starts (Enter ends it, pasted line breaks become spaces; `multiline` on `TitleField`).
- **Removing**: in edit mode each row has a small **×** that floats over the right end of the row (it doesn't take any width, so text doesn't re-wrap when edit mode starts). *Remove row* in a row's right-click menu ([[#Adding rows]]) and *Remove table* in a table head's right-click menu and the **... menu button** at the right end of the table head (it also holds *Remove table*; it asks first when the table has rows) work in both modes. There are no move arrows: rows and tables are reordered by dragging.
- Each card has one **... menu button** in its head with *Edit* (puts just that table into edit mode; the entry then reads *Done editing*) and *Remove table*. While the tab is in edit mode, *Edit* is left out. The tab's Edit/View toggle ([[Canvas and Tiles#Tile menu]]) puts every table into edit mode at once.
- **Right-click** on a card (not on a row or in a text field; rows keep their own menu) opens the same options as the `...` button, followed by the **library entries** (*Save to campaign library* / *Save to global library*, or *Update in …*), like the bookmark button. The same goes for the cards of the [[Spell List View]], the [[Card Index View]] and the member cards of a [[Party View]] (see [[Card Index View#Right-click]]).

## Adding rows

- **On an edge**: in a table's edit mode, hovering the edge **between two rows** shows a mana line with a round **plus** on it; clicking adds an empty row there. The same plus shows on the bottom edge of the **last row** and adds a row at the end (it is the only one that is a tab stop, and it stays visible on touch screens, `hover: none`). An empty table shows a plain plus instead. View mode has no such buttons.
- **Before / after a row**: right-clicking a row opens a menu with **Add row before** and **Add row after** (with their own `row-add-before` / `row-add-after` icons), plus *Move row up*, *Move row down* and *Remove row* (and, for entries without a file, [[#Creating a file for an entry]]).

A new row switches its table to edit mode and opens the new row for typing, in view mode too (via the context menu).

## Moving rows

Rows are dragged like the cards of the [[Initiative View#Reordering|initiative]] and [[Party View]] members, by the whole row in both modes (not while its text is being edited). Over a row the drop zones are the same as for party members (`rowDropPlace()`): near its **top or bottom edge** (a third each) a mana bar marks the **gap** the row would go into; over the **middle** the row gets a dashed outline and the two rows **swap** places.

- in the same table the row is **reordered** (gap) or **swapped** (middle);
- in another table of the same file it is **moved** there (`placeRow()`) or swapped with the row under it (`swapRows()`);
- a **linked entry** dropped into another tables file adds a link to its file (`addFileRows()`) and stays in the source, exactly like dropping the file from the sidebar;
- any other row in a table of **another tables file** is **moved** too (there is nothing to swap with, so a drop on the middle of a row inserts before that row): the target inserts it (`insertRows()`, with a fresh id if its id is taken there) and tells the source, which removes it when the drag ends (`markRowMovedOut()` / `takeRowMovedOut()` in `tableEdits.ts`).

Drag data `ROW_DRAG_TYPE`, JSON `{ file, table, row }`. A file entry also carries its file, so it can still be dropped on an initiative or party; it is offered as *copy* only, so dropping it on a sidebar folder never moves the file it stands for.

## File entries

Stat sheets, parties, initiatives and any other file dragged from the **sidebar** (one or several selected) onto a **table card** become entries of that table, in the gap under the pointer (the nearer edge of the row it is dropped on; below the last row when dropped under it), named after the file and stored with `file` ([[Random Tables Format#Row]]). Dropping on the file name in the header or on empty space does nothing, since a file can have several tables. The card is outlined while a file is dragged over it.

A file dropped onto the **middle** of an entry that has no file or table yet **links that entry** to the file (`linkRow()`, the entry keeps its text) instead of adding a new one; the same goes for a linked entry dragged in from another tables file. On an entry that is linked already, or near an edge, the file lands in the gap as above. Several files dropped on a plain entry link the first to it and add the others as new entries after it. The same goes for the other things that can be dragged in: a **table card** of the same file dropped on the middle of a plain entry links that entry to the table (`linkRowToTable()`, no cycles, the entry keeps its text), and a **party member card** (from a [[Party View]]) links the entry to the member's stat sheet; near an edge a table card still becomes a new entry (below). *Unlink file* in the entry's context menu removes the link again (`unlinkRow()`); the entry keeps its text, or the file's name if it had none.

An entry with a file is a **link**: clicking it opens the file as a tab. A small **icon of the file's type** (stat sheet, initiative, party, random tables, or a plain file for anything else, [[Icons]]) sits at the right end of the row; the type is read from the open document or from the file in the background, and the tooltip names it. In edit mode the icon is hidden and the remove × takes its place. In view mode the entry can be dragged out like a sidebar row, onto an [[Initiative View]] or [[Party View]] (view, tab header or sidebar row, [[Window Layout#Sidebar]]), or into another table, where it works like dropping the linked file: in another tables file it adds a link and the entry stays in the source ([[#Moving rows]]). In edit mode a click edits its label.

A **tab** can be used as such a handle too: dragging a tab also carries its file (`Tab.tsx`), so it can be dropped on an initiative or party row in the sidebar or on their tab headers. Dropping it onto a view inside the tile layout still moves the tab, as dockview handles those drops itself. Dragging a tab doesn't open it; only a click does ([[Canvas and Tiles#Tabs]]).

## Table entries

### Card entries

Cards of a [[Card Index View|card index]] (spell, feature, item, stat card; dragged by their head) and spells of a [[Spell List View|spell list]] dropped onto the rows work like dropped files: on the middle of a plain entry they **link** it (`linkRowToCard()`), near an edge or elsewhere on the rows they become a **new entry** named after the card (`addCardRow()`, `readCardRef()` in `tableEdits.ts`). The entry is stored with `file` = the index and `card` = the card's id ([[Random Tables Format#Row]]; the id keeps the link when the card is renamed). Clicking it in view mode opens the file and **focuses the card** (it is scrolled to, focused and flashes, like a `[[Index#Card]]` link: `useTableFocus`); **Ctrl / Cmd+click** does so in a new background tab. Spells of a spell list link the file only (no card focus there yet). Table cards still become table entries as described below. A card entry dragged into another tables file is copied with its card link.

A **table card dropped on the rows of another card** of the same file becomes an **entry** of that table: a row named after the dropped table, in the gap under the pointer (the same mana bar as for rows and files), stored with `table` = the dropped table's id ([[Random Tables Format#Row]]). Dropping on the card's head, border or the space around the cards still moves or swaps cards as before. A table can't become an entry of itself, directly or through other tables (`addTableRow()` / `leadsTo()` in `tableEdits.ts`). A small `table` icon at the right end of the row (hidden in edit mode, like file icons) marks such an entry and shows and rolls that table when pressed (see Rolling below). In view mode its text is a link too, like the text of a file entry: a click **shows** that table (its tab is activated, or opened when it is another file, and the card is scrolled to the middle, focused and flashes once; `jumpToTable()` and `showTable()` in `TablesView.tsx`, the request goes through `tableFocus.ts` so a file that is still loading shows it as soon as it is there), a click to its right edits the label; in edit mode it is an ordinary editable label. *Unlink table* in the entry's context menu turns it into a plain entry again.

**Rolling**: an entry that stands for a table is **not rolled automatically** when it is hit. Its name is a link that scrolls the card of that table into the middle of the tab (`showTable()` in `TablesView.tsx`), like a click on a linked sheet opens it. Its `table` icon does the same **and rolls** on that table (`jumpToTable()`), so the dice popup opens for it. Removing the referenced table turns the entry into a plain one. 

### Tables in other files

A table card dragged from **another tables file** onto the rows of a card (middle of a plain entry: links that entry; near an edge: a new entry) **links** to it instead of moving it: the entry is stored with `table` and `tableFile` (path of that file, [[Random Tables Format#Row]]; `addRemoteTableRow()` / `linkRowToRemoteTable()`), and the table stays where it is. Clicking the entry opens that file in a new tab (or activates it) and scrolls to that table; its `table` icon rolls on the table there (`loadRemoteTable()` in `remoteTable.ts`, the dice popup is titled with that file's name). Dropped anywhere else (head, border, empty space) the table is **moved** ([[#Adding and reordering tables]]).

**Links survive moves.** Renaming or moving the other file rewrites `tableFile` like any file reference, and deleting it unlinks the entry ([[Documents#Renames and deletions]]). When a table is moved into another file, the entries that stood for it, in the file it left, in the file it went into and in every other tables file of the campaign, are pointed at its new place (`retargetTableLinks()`, `updateTableLinks()` in `references.ts`; open files through the document store, so it can be undone). Links the moved table itself holds keep working: they point back into the file it came from (`copyTable()` with its `from` argument).

## Adding and reordering tables

- **Add table** at the bottom of the view adds an empty table at the end, in edit mode with its name focused.
- **Add from library** next to it adds a copy of a table from the campaign or global [[Library]] at the end ([[Library#Random tables]]).
- The **bookmark** button in a table's head, left of the die button, saves the table to the campaign or global library, to use it in other files and campaigns.
- Drag a table by its **head** onto another card: near an edge it goes before or after that card, over the middle the two swap (the same drop zones as party members, `dropZone()` in `features/party/dropZone.ts`).
- A table dragged into another tables file is **moved** there with new ids (drag data `TABLE_DRAG_TYPE`, JSON `{ file, table }`): the target adds the copy and tells the source (`markTableMovedOut()` / `takeTableMovedOut()` in `tableEdits.ts`), which removes the table when the drag ends, without asking. Dropping within the same file keeps reordering; a cancelled drag removes nothing.

## Code

`tableEdits.ts` holds the pure changes (`addTable`, `moveTable`, `dropTable`, `swapTables`, `copyTable`, `addRow`, `addFileRows`, `linkRow`, `linkRowToTable`, `moveRow`, `placeRow`, `swapRows`, `insertRows`, `removeRow`, `rowDropPlace` …), tested in `tableEdits.test.ts`; `tableDice.ts` the dice (`tableDice`, `rollRange`, `firstRowNumber`, `rowForRoll`, `diceMismatch`), tested in `tableDice.test.ts`; the view in `TablesView.tsx` (tested in `TablesView.test.tsx`) uses them and keeps the per-table edit mode and the last rolls in component state. It reuses `useFocusNew()` from the stat sheet.

## Related
- [[Random Tables Format]]
- [[Dice Roller]]
- [[Party View]]
- [[Window Layout]]
- [[Library]]
