---
tags: [ui]
status: experimental
---
# Tables View

Back to [[index]] · Shows a [[Tables Format|Tables]] file · Code: `src/features/tables/` (`TablesView.tsx`, `tableEdits.ts`) · Styles: `src/styles/tables.css`

> [!warning] Experimental
> The tables view is new; its look and behaviour may still change. The header shows an *Experimental* badge.

The tab view of tables files: roll tables as cards, laid out like the member cards of the [[Party View]] (they wrap into columns on wide tiles). Create a file with the toolbar's **New tables** button (`table` icon, [[Window Layout#Toolbar]]), which creates *New tables.json* in the current folder and focuses its name, or with **New Tables** in the sidebar's new-file menu.

```text
┌────────────────────────────────────────────────────────────────┐
│ Random Tables                                                   │
│ 2 tables  EXPERIMENTAL                                          │
├───────────────────────────────┬────────────────────────────────┤
│ Weather on the road [⬢ 1d6] ✎ │ Tavern rumours     [⬢ 1d4]  ✎ │
│ Rolled 3                Clear │  1  The miller's daughter …    │
│  1  Clear skies …             │  2  Goblins have been …        │
│  2  Light drizzle …           │  3  A travelling priest …      │
│▌ 3  Thick morning fog …       │  4  The ferryman …             │
│  4  Strong winds …            │              (+)               │
│              (+)              │                                │
└───────────────────────────────┴────────────────────────────────┘
                         [+ Add table]
```

## Rolling

The die button in a table's head shows **1d*n***, where *n* is the number of rows. Pressing it opens the [[Dice Roller]] with that die, titled *File · Table*. When the result is revealed, the card shows **Rolled *k*** (with *Clear*) and the *k*-th row is **highlighted** with a mana background and a bar on its left edge. Rerolling in the popup moves the highlight; a total outside the table (e.g. after adding a modifier in the popup) lands on the first or last row and says which row it is. Tables with fewer than two rows can't be rolled (the smallest die is a d2).

The last roll is kept per open tab and is not saved. Adding, moving or removing rows of a table clears its highlight, since the numbers change.

## Editing a table

- Each card has a small **pencil** in its head that puts just that table into edit mode (a tick ends it), like the cards of the [[Initiative View]] and [[Party View]]. The tab's Edit/View toggle ([[Canvas and Tiles#Tile menu]]) puts every table into edit mode at once. The name in the header is edited by clicking it, in view and edit mode ([[Documents#Document titles]]).
- In edit mode the table name and every row are text fields. **Enter** in a row adds a new row right below it and moves there, so a whole table can be typed in one go; Enter in the name of an empty table adds its first row. Each row has a × to remove it; the head has *Move up*, *Move down* and *Remove table* (asks first when the table has rows).

## Adding rows

- **At the bottom**: in a table's edit mode, hovering below the last row shows a **plus** button that adds an empty row at the end. It is always visible on touch screens (`hover: none`) and when it has keyboard focus. View mode has no such button.
- **Between rows**: right-clicking a row opens a menu with **Add row before** and **Add row after**, plus *Move row up*, *Move row down* and *Remove row* (and, for entries without a file, [[#Creating a file for an entry]]).

A new row switches its table to edit mode and focuses the new row, in view mode too (via the context menu).

## File entries

Stat sheets, parties, initiatives and any other file dragged from the **sidebar** (one or several selected) onto a **table card** become entries at the bottom of that table, named after the file and stored with `file` ([[Tables Format#Row]]). Dropping on the file name in the header or on empty space does nothing, since a file can have several tables. The card is outlined while a file is dragged over it.

An entry with a file is a **link**: clicking it opens the file as a tab. In view mode the entry can be dragged out like a sidebar row, onto an [[Initiative View]] or [[Party View]] (view, tab header or sidebar row, [[Window Layout#Sidebar]]) or into another table. In edit mode its text is the label.

### Creating a file for an entry

Right-clicking an entry **without** a file adds a section to its menu that creates a new file and links the entry to it:

- **New Stat Sheet for entry**, **New Initiative for entry**, **New Party for entry**: a blank file named after the entry (*New Stat Sheet* etc. when the entry is empty; "Goblin 2.json" when the name is taken).
- **New Stat Sheet from SRD for entry…**: opens **New stat sheet from the SRD** ([[SRD Import#Creatures]]); *Create stat sheet* saves the creature under its own name.

The file goes into the folder of the tables file and opens as a tab (stat sheets in edit mode, like new sheets from the sidebar). The entry keeps its text; an empty entry gets the file's name. Entries that already have a file don't show the section.

A **tab** can be used as such a handle too: dragging a tab also carries its file (`Tab.tsx`), so it can be dropped on an initiative or party row in the sidebar or on their tab headers. Dropping it onto a view inside the tile layout still moves the tab, as dockview handles those drops itself.

## Adding and reordering tables

- **Add table** at the bottom of the view adds an empty table at the end, in edit mode with its name focused.
- **Add from library** next to it adds a copy of a table from the campaign or global [[Library]] at the end ([[Library#Random tables]]).
- The **bookmark** button in a table's head, left of the die button (outside edit mode), saves the table to the campaign or global library, to use it in other files and campaigns.
- Drag a table by its **head** (outside edit mode) onto another card: near an edge it goes before or after that card, over the middle the two swap (the same drop zones as party members, `dropZone()` in `features/party/dropZone.ts`). In edit mode the *Move up* / *Move down* buttons do the same.
- A table dragged into another tables file is **copied** there with new ids (drag data `TABLE_DRAG_TYPE`, JSON `{ file, table }`).

## Code

`tableEdits.ts` holds the pure changes (`addTable`, `moveTable`, `dropTable`, `swapTables`, `copyTable`, `addRow`, `addFileRows`, `linkRow`, `moveRow`, `removeRow`, `rowForRoll` …), tested in `tableEdits.test.ts`; the view in `TablesView.tsx` (tested in `TablesView.test.tsx`) uses them and keeps the per-table edit mode and the last rolls in component state. It reuses `CardEditToggle` from `features/initiative/CombatantParts.tsx` and `useFocusNew()` from the stat sheet.

## Related
- [[Tables Format]]
- [[Dice Roller]]
- [[Party View]]
- [[Window Layout]]
- [[Library]]
