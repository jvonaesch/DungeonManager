---
tags: [ui, data]
---
# Library

Back to [[index]] · Code: `src/features/library/` · Styles: `src/styles/library.css` · Used by the [[Stat Sheet View]] and the [[Random Tables View]] · SRD search: [[SRD Import]]

Features and traits (Darkvision, Rage, Pack Tactics, …) and spells (Fireball, Shield, …) often appear on many stat sheets, and the same creatures (a goblin, a bandit captain) appear in many encounters. The library keeps them for re-use, so they are typed (or imported from the SRD) once. There is a library for **features**, one for **spells**, one for whole **stat sheets** ([[#Stat sheets]]) and one for **random tables** ([[#Random tables]]) and one for **items** ([[#Items]]); they work the same way.

## Two libraries per kind

| Library | Where it is kept | Shared by |
| --- | --- | --- |
| **Campaign library** | `.dungeon-manager/feature-library.json`, `.dungeon-manager/spell-library.json`, `.dungeon-manager/sheet-library.json` and `.dungeon-manager/table-library.json` and `.dungeon-manager/item-library.json` in the campaign folder (see [[Campaign Vault]]), so it travels with the campaign | All sheets of this campaign |
| **Global library** | This browser (`localStorage`, keys `dm-feature-library`, `dm-spell-library`, `dm-sheet-library`, `dm-table-library` and `dm-item-library`) | All campaigns opened in this browser or [[Desktop App]] |

**The global library is the top of the hierarchy**, the campaign library comes second, and every other file (spell lists, card indexes, stat sheets) below them; in lists and menus the global library is shown first. **Features** are not copied either: a feature [[Feature Links|links]] to the global library directly (`link.global`). **Spells** are not copied: a spell [[Spell Links|links]] to the global library directly (`link.global`), and a link to a global spell needs that library, so on another device it keeps the spell's own copy until the library has it. **Items** are not copied either: like spells they [[Item Links|link]] to the global library directly (`link.global`). Stat sheets and random tables are not copied: the new file, the initiative participants or the tables file hold everything they need. Read-only snapshots keep their campaign library in `localStorage` (`dm-feature-library:<folder name>`, `dm-spell-library:<folder name>`), like the [[Dice Roller#Common rolls|common rolls]].

## Using it on a stat sheet

In [[Stat Sheet View#Modes|edit mode]], the *Features & Traits* and *Spellcasting* cards have:

- the **"..." menu** on each feature and spell ([[Stat Sheet View#Reordering features and spells]]) with *Save to campaign library* and *Save to global library* (*Update in …* when the library already has an entry with that name, which is then replaced). The menu button lights up for a moment to confirm it (screen readers hear "Saved to … library"). Entries without a name cannot be saved. A spell's *prepared* mark is not stored in the library.
- **Add from library** below the features and **Add spell from library** below the spells: open the library dialog for that kind.

The pick dialog (title *Add from library*) has two views:

(The type selector and the *Saved* / *Search …* switch sit on rows of their own, `.feature-library__views`: the switch only shows for some types, so next to the selector it would move the selector's line breaks when another type is chosen. Each selector's radio group has its own name, `useId`, since the library tab and the popup can both be mounted.)

- **Saved** lists *This campaign* and *All campaigns* (without an open campaign only the global one), each sorted by name, with a search field that matches name, source and description (for spells also the level, e.g. "cantrip" or "level 3"); all words must match. Clicking an entry opens it in a [[Popup]] (like the *Enlarge* button of a card) with the entry's text and, in its footer, *Cancel* and *Use this feature* (or spell, item, table, stat sheet); *Use this …* adds a **copy** to the sheet and closes the dialog; later changes to the library do not change sheets, and changes on a sheet do not change the library until it is saved again.
- **Search the SRD** searches the D&D 5e SRD and A5e and other third-party books on Open5e ([[SRD Import#Sources]]). Clicking a result opens a read-only [[Popup]] with its text; *Add to sheet* in the popup's footer adds it and saves it to the campaign library (unless the campaign has an entry with that name).

## Stat sheets

A whole stat sheet can be kept in the library as a **template**, to start new sheets or initiative participants from it.

- **Saving**: the **bookmark** button next to the name of an open stat sheet, in view and edit mode (also in read-only campaigns for the global library), has *Save to campaign library* and *Save to global library* (*Update in …* when the library already has a sheet with that name). The sheet is stored without its play state: hit points full, no temporary hit points, status effects, concentration, death saves or inspiration, all spell slots and resources unused. The portrait is dropped, since it is an image of one campaign folder. Sheets without a name cannot be saved.
- **New file**: *Add from library → Stat Sheet from library…* (the group is the last entry of the sidebar's new-file menu, a submenu next to *New file* in folder and root context menus; see [[Campaign Vault#File operations]] and [[Window Layout#Add from library]]) opens the dialog (title *New stat sheet from library*) on the saved entries with **this campaign's library listed first**. *Item from library…* does the same for the Items library and starts a new [[Item View|item file]]; both pickers pass `first: 'campaign'` to `openSheetLibrary()` / `openItemLibrary()`. Picking a sheet shows the usual name field in the file tree with the sheet's name proposed; Enter creates the file (its `name` is the file name, like any new file) and opens it in edit mode.
- **Initiative and party**: *Choose library entry…* under *From library* in the *Add participants* card of the [[Initiative View#Adding participants|Initiative View]] and the *Add members* card of the [[Party View]] (title *Choose library entry*). Picking fills the card's name field; *Add n* adds. A saved library sheet has no file, so it is added as unlinked copies with its hit points, armor class, speed and initiative bonus; a campaign file found while searching is linked; an SRD creature follows the setting *Dragging SRD entries into files*. The card's **Quantity** adds several numbered creatures, characters are added once. The pick tells where it comes from (`SheetOrigin`, the third argument of `onPick` inside the dialog).

In the library editor, *Stat sheets* lists both libraries with kind, challenge rating or level and race. Clicking a sheet renames it; to change anything else, create a file from it, change that and save it again. There is no *New stat sheet* button. **Search the SRD** searches SRD creatures ([[SRD Import#Creatures]]): *Create stat sheet* (with a campaign open) writes the creature as a new stat sheet file in the current folder; *Save to campaign library* / *Save to global library* keep the converted creature as a template (without play state, like any saved sheet); in the pick dialogs (new file, initiative) *Use this creature* picks it directly.

A [[Card Index View|card index]] takes spells, features, random tables and items from the libraries the same way. A [[Spell List View|spell list file]] holds spells outside the library; it takes spells from the spell library with **Add from library**, and spells can be [[Spell Links|linked]] to a global or campaign library spell.

## Items

Items (a rope, a lantern, an equipment pack) can be kept in the library to make **item cards** ([[Card Index View]]). A library item keeps its **name**, **notes**, the **contents** of a pack and its optional stat fields and tags ([[Item Fields]]), but **no quantity**: only stat sheets count items.

- **Saving**: the bookmark in the head of an item card, or *Save to global library* / *Save to campaign library* in its menu or right-click menu. The bookmark of an item file saves it the same way and links the file to the saved entry (see [[Item View]]).
- **Using**: **Add from library > Item…** at the bottom of a card index copies the item into the index as a card.
- **Editing**: in the library editor, *Items* lists both libraries; **New item** adds one (name and notes), clicking an item edits it. **Search the SRD** searches SRD equipment and magic items ([[SRD Import#Equipment]]): in the editor a result can be saved to either library, or (with a campaign open) written as a new item file with *Create item*; in the pick dialogs (item card in a card index, *Item from library…*) *Use this item* picks it directly as an unlinked copy.

## Files

When a library popup picks an entry (not when it edits the libraries) and the campaign is open, a third section **In campaign files** comes below the global and campaign libraries as soon as the search has two letters. It looks lazily, one file after the other and after a short typing pause, through the item files, the item, spell and feature cards of the card indices and the items, spells and features of the stat sheets of the campaign (the stat sheet files themselves for stat sheets); names must match every word of the search, item files also by file name. Each hit shows where it is (*Item file*, *Card index*, *Stat sheet* and the path); using it adds a copy. Parsed files are cached until their modification time changes (`fileSearch.ts`). Random tables have no file search.

## Random tables

Roll tables of a [[Random Tables View|tables file]] (weather, rumours, loot, …) can be kept in the library to use them in other tables files and, through the global library, in other campaigns. A library table keeps its **name**, its **die** (when it has one of its own, with what a roll without a row does, [[Random Tables View#Dice]]) and the **text of its rows** in roll order. Entries that are a link to a file ([[Random Tables View#File entries]]) keep their label but not the link, since that file belongs to one campaign folder.

- **Saving**: the **bookmark** button in the head of a table card, left of the die button (also in read-only campaigns for the global library) has *Save to campaign library* and *Save to global library* (*Update in …* when the library already has a table with that name). Tables without a name cannot be saved.
- **Using**: **Add from library** next to *Add table* at the bottom of the [[Random Tables View]] opens the dialog (title *Add from library*). Picking a table adds a copy at the end of the file, with new ids; later changes to the library do not change the file.
- **Editing**: in the library editor, *Random tables* lists both libraries with the die and the number of rows (e.g. *1d6 · 6 rows*) and the first rows. **New table** adds one; clicking a table opens it in the popup as the **card of the [[Random Tables View]] in edit mode** (the same component, `TablesView` in `bare` mode on a file with just this table): the name is edited in the card head, the die and out-of-range behaviour in its die field, and rows are typed, added with the plus between rows, reordered by dragging and removed like in a tables file. Rows left empty are dropped on save, and the card's own bookmark button is hidden there. There is no SRD search for tables.

## Editing the libraries

The **Library** button (`book` icon) in the [[Window Layout#Toolbar|toolbar]] opens the same dialog in edit mode, without a stat sheet. *Features* / *Spells* / *Stat sheets* / *Random tables* / *Items* at the top switch the kind, *Saved* / *Search the SRD* the view (without the SRD, *Search Steel Compendium* and the like for the [[Library Sources|library sources]] and [[Creature Sources|creature sources]] of the campaign's extensions, with the same result rows and actions).

### Library as a tab

With the setting *Open the library in a tab* (see [[Settings]]) `manageLibrary()` adds a single *Library* tab to the active tile (or focuses it if open) instead of opening the dialog. The tab shows the same content (`LibraryPanel`) and is saved with the layout. This is the default (setting on); with it off the toolbar button opens the dialog. The phone layout always uses the dialog. In the tab the entries can be [[#Dragging entries|dragged]] out.

### Dragging entries

In the library tab (not the dialog) *Features*, *Spells*, *Items*, *Random tables* and *Stat sheets* entries can be dragged, as copies, onto everything that takes the same thing from a file: [[Card Index View|card indexes]] (as a card), stat sheets (feature, equipment and spell lists), spell lists and tables files. The drag data is the same as for a card (`libraryDrag.ts`) with an empty `file`, which receivers read as *from the library*: nothing is moved out and no link to a file is made. Features, spells and items carry a synced [[Feature Links|link]] to the library entry they come from (`link.library` for the campaign library, `link.global` for the global one), so the dropped copy follows it and falls back to it; the setting *Link entries dragged from the library* ([[Settings]], default on) turns this off and the copy is plain. Tables carry a link to the library table too (see [[Library Links#Random tables]]); in a card index a dropped table is a linked card.

Items, stat sheets, spells and tables are file types of their own (spells as a spell list, tables as a tables file, both deprecated types) and carry a second drag type (`LIBRARY_ENTRY_DRAG_TYPE`, `libraryFiles.ts`). Dropped on a folder or the empty space of the sidebar's [[Window Layout#Sidebar|file tree]] they create that file there (an item file, stat sheet, spell list or tables file, named like the entry; a number is added when the name is taken). Item files and spell lists are **linked** to the library entry they come from; holding Ctrl / Cmd while dropping makes an unlinked copy. The same goes for *From library* when creating an item file (the file is linked); dropped on a file row that can't hold them they create it in the folder of that file. Features are only cards, so they never create files. Dropped on a file row (or the tab header) of a file that can hold the entry it is added to it: features, items, spells and tables into a card index, spells into a spell list, tables into a tables file, features, items and spells into a stat sheet (see `dropIntoFile.ts`). A stat sheet dropped on an **initiative or party** row (or tab header) opens a popup (`SheetDropDialog`): *Create a stat sheet file* next to that file and add it linked, or *Add ad hoc* (a participant / member with the sheet's hit points and armor class, no file). On a card index it always becomes a stat sheet file with a stat card. Pick dialogs (add to a sheet, new file from library) stay popups.

- **New feature** / **New spell** in the header of *This campaign* or *All campaigns* adds an entry there (name, source, description; spells also a level from cantrip to 9, damage or healing dice such as `8d6`, the casting details and a *Concentration* checkbox).
- Clicking an entry opens it in a [[Popup]] that is in **view mode by default** (the entry as text, *Close* and *Edit* buttons; *Rename* for stat sheets); *Edit* switches to the editable form. *New …* opens the form directly. In edit mode the popup (also *New …*) has a **title that is the name field**, set larger than a plain popup title and marked so browsers don't offer saved names or addresses for it (`autocomplete="off"`, no `name` that looks like an address; no separate frame or colour around the form, nothing changes in how spells are edited on a stat sheet); the buttons are in its footer: *Save* (with a tick icon; *Create feature* etc. for a new entry) writes it back (renames included) and **returns the popup to view mode** instead of closing it (*Close* then closes), *Cancel* discards. Names must stay unique in each library.
- The book / bookmark button next to an entry copies it into the other library (asks before replacing an entry with the same name there).
- The trash button deletes it, after a confirmation dialog that says which library it is deleted from and that this cannot be undone. Enter confirms the deletion, Escape or *Cancel* keeps the entry.
- In *Search the SRD*, a result can be dragged into card indexes ([[SRD Import#Dragging]]) or saved to the campaign or the global library ([[SRD Import#Saving results]]).

Without an open campaign only the global library is shown. Edits never change stat sheets that already use an entry.

## File format

```json
{
  "version": 1,
  "features": [
    { "name": "Darkvision", "description": "You can see in dim light within 60 feet…", "source": "Elf" },
    { "name": "Pack Tactics", "description": "Advantage on attack rolls…" }
  ]
}
```

```json
{
  "version": 1,
  "spells": [{ "name": "Fireball", "level": 3, "damage": "8d6", "school": "Evocation", "castingTime": "1 action", "range": "150 feet", "components": "V, S, M (…)", "duration": "Instantaneous", "description": "A bright streak …", "source": "SRD 5.1" }]
}
```

```json
{
  "version": 1,
  "sheets": [{ "type": "statSheet", "version": 1, "kind": "creature", "name": "Goblin", "challengeRating": "1/4", "…": "…" }]
}
```

```json
{
  "version": 1,
  "tables": [{ "name": "Weather on the road", "rows": [{ "text": "Clear skies" }, { "text": "Light drizzle" }] }]
}
```

Stat sheet entries are complete stat sheets ([[Stat Sheet Format]]) as templates (see [[#Stat sheets]]). Feature entries use the fields of a stat sheet feature (`name`, `description`, `source?`); spell entries the fields of a stat sheet spell without `prepared` (`name`, `level` 0–9, `description?`, `damage?`, `school?`, `castingTime?`, `range?`, `components?`, `duration?`, `concentration?`) plus `source?` (see [[Stat Sheet Format]]). Random table entries have a `name` and `rows` (each `{ "text" }`, in roll order; no ids or `file`, see [[Random Tables Format]]). Other fields are not stored. Names are unique regardless of case. Entries that are not valid are skipped; a missing or broken file means an empty library.

## Code

| File | Contents |
| --- | --- |
| `libraryStore.ts` | Shared machinery: `libraryHelpers(config)` (upsert, remove, has, search, parse, serialize) and `createLibraryStore(config)`, a zustand store with `campaign`, `global` (persisted), `load()`, `save(scope, entry)`, `remove(scope, name)`, `update(scope, oldName, entry)`, `use(scope, entry)`. Reloads when another campaign opens. |
| `featureLibrary.ts` | The feature library (`useFeatureLibrary`, `upsertFeature`, `searchFeatures`, …) |
| `spellLibrary.ts` | The spell library (`useSpellLibrary`, `LibrarySpell`, `toLibrarySpell`, `spellLevelLabel`, …) |
| `sheetLibrary.ts` | The stat sheet library (`useSheetLibrary`, `toLibrarySheet` (template without play state), `sheetSummary`, …); its config sets `copyOnUse: false` |
| `tableLibrary.ts` | The random table library (`useTableLibrary`, `LibraryTable`, `toLibraryTable` (name and row texts only), `fromLibraryTable` (a copy with fresh ids for a tables file), `tableSummary`, …); its config sets `copyOnUse: false` |
| `libraryPicker.ts` | Dialog state: `openFeatureLibrary(onPick)` / `openSpellLibrary(onPick)` (pick for a sheet), `openSheetLibrary(onPick, title)` (pick a stat sheet template), `openTableLibrary(onPick)` (pick a random table), `manageLibrary()` (toolbar, edit mode), `closeLibrary()` |
| `libraryDrag.ts` | `libraryDragData(kind, entry)` / `libraryDragProps` : the drag data of a library entry (see [[#Dragging entries]]) |
| `libraryFiles.ts` | `LIBRARY_ENTRY_DRAG_TYPE`, `fileFromLibraryEntry()`, `createFileFromLibraryDrag()` : the file a dragged item, stat sheet, spell or table becomes in the sidebar |
| `sheetDrop.ts`, `SheetDropDialog.tsx` | The popup that asks what a library stat sheet dropped on (or an SRD creature added to) an initiative or party becomes; `chooseSrdSheetDrop()` answers from the SRD setting first, offers *Save to the campaign library* and *Always do this* for SRD creatures, and does the library save itself |
| `LibraryPanel.tsx` | The library as a dockview tab (component `library`), rendering `LibraryContent` |
| `LibraryDialog.tsx` | The dialog (kind and view switches, pick and edit mode, entry popup (editor or preview)), mounted once in `App.tsx` |
| `SaveToLibraryButton.tsx` | The bookmark button next to the sheet's name and in the head of a table card |
| `useSaveToLibrary.ts` | The save menu entries and "Saved to …" note shared by the bookmark button and the feature / spell row menu |

## Related
- [[SRD Import]]
- [[Stat Sheet View]]
- [[Stat Sheet Format]]
- [[Campaign Vault]]
- [[Initiative View]]
- [[Random Tables View]]
- [[Icons]]

## Creating files from entries

Stat sheets and items have a file type of their own, so in the library dialog (opened with the toolbar **Library** button) every such entry can become a file: from the **campaign library**, the **global library** and the **SRD / Open5e results** alike. Right-click an entry (or an SRD result) → *Create item file* / *Create stat sheet file*, or press the same button in the entry's popup (SRD results: *Create item* / *Create stat sheet*). All routes call `createFileFromEntry()` in `LibraryDialog.tsx`: the file is written in the current folder, named after the entry, and opened for editing. The toolbar no longer has a separate *Add from library* button; the sidebar menus keep theirs.

**Add to card index.** Every library entry that has a card in a [[Card Index View|card index]] (spells, features, items, random tables, stat sheets) has *Add to card index* in its right-click menu, in the campaign and global library and on SRD results. The campaign's card indexes are listed as a submenu; with more than 8 (`MAX_SUBMENU`) the entry opens a popup with a **search field** instead (`CardIndexPicker.tsx`). The card is **linked to its library entry** (an SRD entry is saved to the campaign library first; a table is copied; a stat sheet becomes a file next to the index with a stat card), and the index opens afterwards (`addToCardIndexEntries()` in `cardIndexMenu.ts`, writing through the same `dropIntoFile()` as dropping onto a sidebar row).
