---
tags: [ui]
---
# Random Tables View

Back to [[index]] · Shows a [[Random Tables Format|Tables]] file · Code: `src/features/tables/` (`TablesView.tsx`, `tableEdits.ts`, `rowLink.ts`, `legacyLinks.ts`) · Styles: `src/styles/tables.css`

**Deprecated: this view gets no new features** (use *table* cards in a [[Card Index View|card index]]). The tab view of random tables files (labelled *Random Tables* everywhere in the app; existing files keep working, but the toolbar and the new-file menus no longer offer to create new ones, a [[Card Index View|card index]] holds tables too): roll tables as cards, laid out in **columns** (CSS `column-width: 300px`, no uneven gaps between cards of different height, shared with the [[Spell List View]]). Create a file with the toolbar's **New random tables** button (`table` icon, [[Window Layout#Toolbar]]), which creates *New random tables.json* in the current folder and focuses its name, or with **New Random Tables** in the sidebar's new-file menu.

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

The die button in a table's head (outside edit mode) shows the table's die: **1d*n*** by default, where *n* is the number of rows, or the table's own die ([[#Dice]]). A table can also be linked from texts by name (`[[Tables doc#Table name]]`) or shown with a roll button inside a text (`![[Tables doc#Table name]]`), see [[Text View#Embeds]]. It has no border: like the stat frames of the [[Initiative View]] it sits on the slightly darker `--color-surface` background, and is compact. Pressing it opens the [[Dice Roller]] with that die, titled *File · Table*. When the result is revealed, the card shows **Rolled *k*** (with *Clear*) and the row numbered *k* is **highlighted** with a mana background and a bar on its left edge. Rerolling in the popup moves the highlight. Tables with fewer than two rows can't be rolled with the default die (the smallest standard die is a d2); with a die of their own one row is enough.

**Rows look like table rows, not buttons**: square corners and the same background as the card (or the page, in an inline table); only the rolled row, a row being edited and the drop targets are tinted. A single table inlined in a text has only a subtle thin frame ([[Text View#Embeds]]). Embedded tables are not indented by the text's list padding, so title and row lines align.

The rows are numbered from the **lowest possible roll**: 1 for 1d*n*, 2 for 2d6, 3 for 1d8+2 or 4d6kh3. A total without a row (e.g. 11 on 2d6 with only eight rows, or after adding a modifier in the popup) is **rolled again** in the popup by default; after 20 misses in a row, or when the popup was closed while it was still shuffling, it lands on the nearest row instead and the card says which (*Rolled 14 (row 9)*). A table can be set to always take the nearest row ([[#Dice]]).

The last roll is kept per open tab and is not saved. Adding, moving or removing rows of a table, or changing its die, clears its highlight, since the numbers change.

## Dice

In edit mode the **roll button turns into an input** in the same place, with the same frame (`DieField` in `TablesView.tsx`, logic in `tableDice.ts`):

- **Die**: drawn with a thick (2× stroke) dashed frame on a transparent background so it reads as an input, not the roll button; the frame, the dice icon and the text are one colour (gray; mana when focused, danger when the notation is unreadable). Any dice notation the [[Dice Roller#Notation|dice roller]] reads, e.g. `2d6`, `1d100`, `1d8+2`, `4d6kh3`. Empty (placeholder *1d*n**) means one side per row, which follows the row count. Unreadable notation is marked as invalid (its error is the field's tooltip) and not saved.
- **(!)**: a small warning icon next to it, **only in edit mode**, when the die and the rows don't match. Its tooltip says how: *2d6 rolls 2–12, but the rows only go to 9: rolls of 10–12 are rolled again* (or *land on the last row*), or *1d4 rolls 1–4: rows 5–6 can never be rolled*. Clicking it opens a menu with what a roll without a row does: **Roll again** (default) or **Take the nearest row**. View mode shows no warning.

Stored as `dice` and `outOfRange` on the table ([[Random Tables Format#Table]]).

## Editing a table

**View and edit mode look almost the same.** The visual differences are that the roll button becomes the die input ([[#Dice]]), that the plus shows when hovering an edge ([[#Adding rows]]) and that rows get a remove ×. Everything else works in both modes:

- **Table names** are shown as inline markdown (strikethrough, links; a click on a link follows it instead of editing) and edited by clicking them (plain text, like renaming a document, `TitleField`, [[Documents#Document titles]]): Enter or leaving the field ends editing, Escape restores the text it had before; every change goes into the file at once (autosave, undo).
- **Entries are markdown** (`InlineField`, [[Markdown Fields#Inline fields]]): bold, italic, strikethrough, highlights, code and links. Not typed in, a row shows the rendered text; clicking its text or **the space next to it** (or Tab, or Enter on it) opens the one-line live-preview editor in its place (symbols hidden away from the cursor, `[[` completes with the campaign's files, a link opens with Ctrl / Cmd+click while editing). Enter or leaving the field ends editing, Escape restores the text it had before. In edit mode **Enter** also adds a new row right below and starts typing there, so a whole table can be typed in one go (Enter in the name of an empty table adds its first row). The row isn't draggable while it is typed in, so text can be selected with the mouse.
- **Entries that are a link** (their whole text is one link to a file, card or table, [[#File entries]]) look like links in both modes: a click on the link opens its target, a click on the space to the right of it edits the text.
- **Removing**: in edit mode each row has a small **×** that floats over the right end of the row (it doesn't take any width, so text doesn't re-wrap when edit mode starts). *Remove row* in a row's right-click menu ([[#Adding rows]]) and *Remove table* in a table head's right-click menu and the **... menu button** at the right end of the table head (it also holds *Remove table*; it asks first when the table has rows) work in both modes. There are no move arrows: rows and tables are reordered by dragging.
- Each card has one **... menu button** in its head with *Edit* (puts just that table into edit mode; the entry then reads *Done editing*) and *Remove table*. While the tab is in edit mode, *Edit* is left out. The tab's Edit/View toggle ([[Canvas and Tiles#Tile menu]]) puts every table into edit mode at once.
- **Right-click** on a card (not on a row or in a text field; rows keep their own menu) opens the same options as the `...` button, followed by the **library entries** (*Save to campaign library* / *Save to global library*, or *Update in …*), like the bookmark button. The same goes for the cards of the [[Spell List View]], the [[Card Index View]] and the member cards of a [[Party View]] (see [[Card Index View#Right-click]]).

## Adding rows

- **On an edge**: in a table's edit mode, hovering the edge **between two rows** shows a mana line with a round **plus** on it; clicking adds an empty row there. The same plus shows on the bottom edge of the **last row** and adds a row at the end (it is the only one that is a tab stop, and it stays visible on touch screens, `hover: none`). An empty table shows a plain plus instead. View mode has no such buttons.
- **Before / after a row**: right-clicking a row opens a menu with **Add row before** and **Add row after** (with their own `row-add-before` / `row-add-after` icons), plus *Move row up*, *Move row down* and *Remove row* (and, for entries that are no link, [[#Creating a file for an entry]]).

A new row switches its table to edit mode and opens the new row for typing, in view mode too (via the context menu).

## Moving rows

Rows are dragged like the cards of the [[Initiative View#Reordering|initiative]] and [[Party View]] members, by the whole row in both modes (not while its text is being edited). Over a row the drop zones are the same as for party members (`rowDropPlace()`): near its **top or bottom edge** (a third each) a mana bar marks the **gap** the row would go into; over the **middle** the row gets a dashed outline and the two rows **swap** places.

- in the same table the row is **reordered** (gap) or **swapped** (middle);
- in another table of the same file it is **moved** there (`placeRow()`) or swapped with the row under it (`swapRows()`);
- a **linked entry** dropped into another tables file is **copied** and stays in the source, exactly like dropping the file from the sidebar (a link to a table of the file it came from, `[[#Table]]`, now names that file: `qualifyLink()`);
- any other row in a table of **another tables file** is **moved** too (there is nothing to swap with, so a drop on the middle of a row inserts before that row): the target inserts it (`insertRows()`, with a fresh id if its id is taken there) and tells the source, which removes it when the drag ends (`markRowMovedOut()` / `takeRowMovedOut()` in `tableEdits.ts`).

Drag data `ROW_DRAG_TYPE`, JSON `{ file, table, row }`. An entry that links to a file also carries that file, so it can still be dropped on an initiative or party; it is offered as *copy* only, so dropping it on a sidebar folder never moves the file it stands for. Rows are dragged by their text; the text of a row that is being typed in is selected instead.

## File entries

An entry is **linked** when its whole text is a single markdown link to a file of the campaign: `[[Goblin]]`, `[[Goblin|the boss]]` or `[the boss](creatures/goblin.json)` (`rowLinkOf()` in `rowLink.ts`; a link to the web, or anything more than the link such as `see [[Goblin]]`, is a plain entry with a link in it). There are no extra fields: the link *is* the text, so it can be edited, renamed and followed like any link in a text ([[Text View#Links]], [[Documents#Renames and deletions]]).

Stat sheets, parties, initiatives and any other file dragged from the **sidebar** (one or several selected) onto a **table card** become such entries of that table, in the gap under the pointer (the nearer edge of the row it is dropped on; below the last row when dropped under it), named after the file and written as the shortest `[[name]]` that finds the file (`fileLinkText()`; a `[label](<path>)` link when the name can't be written in one). Dropping on the file name in the header or on empty space does nothing, since a file can have several tables. The card is outlined while a file is dragged over it.

A file dropped onto the **middle** of an entry that is no link yet **links that entry**: its text becomes the label (`[[Goblin|its text]]`). The same goes for a linked entry dragged in from another tables file. On an entry that is a link already, or near an edge, the file lands in the gap as above. Several files dropped on a plain entry link the first to it and add the others as new entries after it. The same goes for the other things that can be dragged in: a **table card** of the same file dropped on the middle of a plain entry links that entry to the table, and a **party member card** (from a [[Party View]]) links the entry to the member's stat sheet; near an edge a table card still becomes a new entry (below). *Remove link* in the entry's context menu turns the entry back into its label (`unlinkRow()`).

Clicking the link opens the file as a tab (**Ctrl / Cmd+click** in a new background tab, like every link). A row that links to a file shows **no icon** for the file's type (only a link to a table has an icon, the one that shows and rolls it, see below). The entry can be dragged out like a sidebar row, onto an [[Initiative View]] or [[Party View]] (view, tab header or sidebar row, [[Window Layout#Sidebar]]), or into another table, where it works like dropping the linked file: in another tables file it is copied and the entry stays in the source ([[#Moving rows]]).

A **tab** can be used as such a handle too: dragging a tab also carries its file (`Tab.tsx`), so it can be dropped on an initiative or party row in the sidebar or on their tab headers. Dropping it onto a view inside the tile layout still moves the tab, as dockview handles those drops itself. Dragging a tab doesn't open it; only a click does ([[Canvas and Tiles#Tabs]]).

## Table entries

### Card entries

Cards of a [[Card Index View|card index]] (spell, feature, item, stat card; dragged by their head) and spells of a [[Spell List View|spell list]] dropped onto the rows work like dropped files: on the middle of a plain entry they **link** it, near an edge or elsewhere on the rows they become a **new entry** named after the card. The entry is a link to the card by its name, `[[Cards#Fireball|Fireball]]` (`readCardRef()` in `tableEdits.ts`, `fileLinkText()`); clicking it opens the file and **focuses the card** (it is scrolled to, focused and flashes, like any `[[Index#Card]]` link: `useLinkActions`, `useTableFocus`); **Ctrl / Cmd+click** does so in a new background tab. Renaming the card rewrites the link, like for links in texts ([[Text View#Links]]). Spells of a spell list link the file only (no card focus there yet), and a card whose name can't be written in a link (it has a `#`, `|` or bracket) links the file only. Table cards still become table entries as described below.

In a [[Card Index View|card index]] the same works between table cards: the entry `[[#Loot|Loot]]` of one table card shows (focuses and flashes) and rolls the table card *Loot* of the index from its `table` icon (`showLinked()` reads the whole index through `loadCardIndexFile()`; a link to a spell or feature card has no icon). A one-table card ignores focus requests for other cards of the index (`bare` in `TablesView` / `SpellListView`).

A **table card dropped on the rows of another card** of the same file becomes an **entry** of that table: a row named after the dropped table, in the gap under the pointer (the same mana bar as for rows and files), written as a link to it in the same file, `[[#Weather|Weather]]`. Dropping on the card's head, border or the space around the cards still moves or swaps cards as before. A small `table` icon at the right end of the row (hidden in edit mode, like file icons) marks such an entry and shows and rolls that table when pressed (see Rolling below). Its text is a link like any other: a click **shows** that table (its tab is activated, or opened when it is another file, and the card is scrolled to the middle, focused and flashes once; `showLinked()` in `TablesView.tsx` for the icon, `useLinkActions` for the link, the request goes through `tableFocus.ts` so a file that is still loading shows it as soon as it is there). A table whose name can't be written in a link (see above) is added as a plain entry. *Remove link* in the entry's context menu turns it into a plain entry again. When the table is removed, the entries that linked to it become plain entries with their label (`removeTable()`).

**Rolling**: an entry that links to a table is **not rolled automatically** when it is hit (so tables can link to each other without cycles). Its link scrolls the card of that table into the middle of the tab, like a click on a linked sheet opens it. Its `table` icon does the same **and rolls** on that table, so the dice popup opens for it.

### Tables in other files

A table card dragged from **another tables file** onto the rows of a card (middle of a plain entry: links that entry; near an edge: a new entry) **links** to it instead of moving it: the entry is `[[Other file#Table name|label]]`, and the table stays where it is. Clicking the entry opens that file in a new tab (or activates it) and scrolls to that table; its `table` icon rolls on the table there (`loadTablesFile()` in `remoteTable.ts`, the dice popup is titled with that file's name). Dropped anywhere else (head, border, empty space) the table is **moved** ([[#Adding and reordering tables]]).

**Links survive renames and moves.** They are text links, so renaming or moving the other file rewrites them like any file reference, and renaming a table rewrites the links to it (`renameAnchorLinks()` in `anchors.ts`, [[Text View#Links]]). A link to a file or table that is deleted stays as a missing link (a click offers to create a note). When a table or card is moved into another tables file or card index (also a card between two card indexes, `updateMovedCardLinks()`), the links `[[Old file#Table]]` in every text and entry of the campaign are pointed at its new place (`updateTableLinks()`, `retargetTableWikiLinks()` in `references.ts`; open files through the document store, so it can be undone); the entries of the file it left that linked to it as `[[#Table]]` now name the file it went into (`removeMovedTable()`, or `updateMovedCardLinks()` for a card index), and links the moved table itself holds to the file it left name that file (`copyTable()` with its `from` argument).

## Adding and reordering tables

- **Add table** at the bottom of the view adds an empty table at the end, in edit mode with its name focused.
- **Add from library** next to it adds a copy of a table from the campaign or global [[Library]] at the end ([[Library#Random tables]]).
- The **bookmark** button in a table's head, left of the die button, saves the table to the campaign or global library, to use it in other files and campaigns.
- Drag a table by its **head** onto another card: near an edge it goes before or after that card, over the middle the two swap (the same drop zones as party members, `dropZone()` in `features/party/dropZone.ts`).
- A table dragged into another tables file is **moved** there with new ids (drag data `TABLE_DRAG_TYPE`, JSON `{ file, table }`): the target adds the copy and tells the source (`markTableMovedOut()` / `takeTableMovedOut()` in `tableEdits.ts`), which removes the table when the drag ends, without asking. Dropping within the same file keeps reordering; a cancelled drag removes nothing.

## Code

`tableEdits.ts` holds the pure changes (`addTable`, `moveTable`, `dropTable`, `swapTables`, `copyTable`, `addRow`, `addRowTexts`, `unlinkRow`, `moveRow`, `placeRow`, `swapRows`, `insertRows`, `removeRow`, `rowDropPlace` …), tested in `tableEdits.test.ts`; `rowLink.ts` reads and writes the links entries are made of (`rowLinkOf`, `fileLinkText`, `qualifyLink`, tested in `rowLink.test.ts`); `legacyLinks.ts` turns old link fields into links ([[Random Tables Format#Older files]]); `tableDice.ts` the dice (`tableDice`, `rollRange`, `firstRowNumber`, `rowForRoll`, `diceMismatch`), tested in `tableDice.test.ts`; the view in `TablesView.tsx` (tested in `TablesView.test.tsx`) uses them and keeps the per-table edit mode and the last rolls in component state. It reuses `useFocusNew()` from the stat sheet.

## Related
- [[Random Tables Format]]
- [[Dice Roller]]
- [[Party View]]
- [[Window Layout]]
- [[Library]]

**A table as a popup body** (the library's table popup and an enlarged table card): `TablesView` with `popout` draws the card without frame, head and padding, so the table fills the popup's whole body; the name is the popup's title and the roll button sits in the popup's header (`PopupHeaderSlot`, a portal). The roll button has a transparent border as wide as the die field's dashed frame, so the die does not move when a card switches between view and edit mode.

With motion enabled, the swap between the roll button (view mode) and the die field (edit mode) is animated: each fades in from the look of the other (`tables-roll-in` / `tables-die-in` in `tables.css`, twice `--duration`; not with reduced motion).
