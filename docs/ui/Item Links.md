---
tags: [ui]
---
# Item Links

Back to [[index]] · Code: `src/features/items/` (`itemLinks.ts`, `itemLinkMenu.ts`, `itemSource.ts`, `useItemLookup.ts`) · Schema: `itemLinkSchema` in `src/types/statSheet.ts`

Items work like the [[Spell Links|spell links]]: an item can be **linked** to another item instead of being an own copy. The link is the `link` field of an equipment item of a stat sheet ([[Stat Sheet Format]]) and of an item card of a [[Card Index View|card index]] ([[Card Index Format]]):

| Field | Meaning |
| --- | --- |
| `global` | Name of an item in the **global item library** ([[Library]]), the top of the hierarchy. |
| `library` | Name of an item in the **campaign item library**. |
| `file`, `item` | Path of a card index file and the `id` of the item card in it. |
| `file` (no `item`) | Path of an **item file** ([[Item Format]], [[Item View]]). |
| `sync` | `true`: the item **updates**, it shows the content of its source (`name`, `notes`, `contents`, the stat fields and `tags` of [[Item Fields]]) and its own copy is ignored. Absent: it keeps its own copy and only remembers where it came from. |

**The quantity is never linked.** It only exists on stat sheets and stays the sheet item's own value, whatever the source says (item cards and library items have none).

## Hierarchy

**Global library → campaign library → item files and card indexes → stat sheet items.** Item files are linkable like item cards: a card or sheet item that links to one shows its notes and contents (the file itself may link on to a library item, a card or another file). Every level may link to any level above it: an item card to a library item, a sheet item to an item card or directly to either library. A synced item shows what its source shows, so a change of a library item reaches the cards and the sheets that follow it. Cycles are cut, and a missing source (a deleted file or card, or a global item this browser does not have) leaves the item's own copy. Using a global item does not copy it into the campaign library (it is linked directly), like spells. Links to a card index follow the file when it is renamed or moved, and are removed when it is deleted ([[Documents#Renames and deletions]]).

## Link options

On a stat sheet the item's `...` menu keeps the link options short: right under *Edit* is the **single most important** one (priority: *Link to item file “…”* when a file with the item's name exists, else *Link to “…” in the campaign/global library* when a library entry has its name, else *Make item file*; a linked item shows its *Linked to …* submenu there instead). Everything else sits in a **File** submenu (other file options, *Make item file*) and a **Library** submenu (*Link to library item…*, the other same-name entries, *Save to / Update in … library*); empty submenus are left out (`itemLinkMenu` in `StatSheetView.tsx`).

In the `...` menu of an item (the item card, and a stat sheet item in view and edit mode). A **linked** item shows one entry, a submenu named **Linked to <library>** (with the source's name in parentheses only when it differs from the item's, e.g. *Linked to campaign library (Rope)*; the same for spells and features) (or *Linked to "<file>" (item file / card index)*) that holds the options below, so the link options stay together. When the item *updates from* a library, that library's *Save to / Update in …* entry is left out of its menus and bookmark, as the item already is that entry:

- **Link to library item…** (items without a link): pick an item from the global or campaign library; the item takes its content and updates from it.
- **Link to item file “<name>”** (stat sheet items without a link): shown only when the campaign has an [[Item View|item file]] whose file name matches the item's name (case ignored). Links the item to that file, synced (`itemFileEntries` in `itemLinkMenu.ts`, found by `useItemFileMatches`).
- **Updates from the card index / global library / campaign library** (linked items, a tick when on): switches updating off (the item keeps what it shows as its own, editable copy, the link stays) or on again.
- **Open card index** / **Open item file** (links to a file): opens it in a new tab.
- **Unlink**: removes the link and keeps the content shown now.

Linked items show a small `link` icon and their name is a **link to the source** ([[Library Links]]); the menu also offers a direct link to a library item with the **same name**, *Open library* for library links, and an item whose source is gone is **decoupled** (keeps its content). **Notes are full markdown** (rendered like spell descriptions, editable in the live editor in edit mode); a note that renders on one line is shown under the name, any other folds behind a chevron.

Linked items show a small `link` icon. On a stat sheet a synced item is read-only (its name and notes), only the quantity stays editable; *Edit* is left out of its menu. *Unpack* uses the contents of the source.

## Editing a linked item

On an item card of a card index a synced item **can be edited**: the change is written to the **source** (the end of its chain of synced links: the global or campaign library entry, or an item card of another file), not to the card. The card shows no hint about it. The name of an item that follows a library entry cannot be changed there (links find library items by name); rename it in the library. The same holds for a synced item on a [[Stat Sheet View|stat sheet]] in edit mode: its notes (and the name, when the source is a card) are written to the source; quantity and other own state stay on the sheet. To edit only the card's own version, switch updating off in the `...` menu. Code: `itemSource.ts`.

On an item card the notes are full markdown too (live editor in edit mode, folded when long), the name is a link to the source, a missing source decouples it and *Save to library* links it.

## Order and library

In view and edit mode the `...` button of a sheet item is also its drag handle: pull it onto another item to move the item there (Ctrl / Cmd copies), or use *Move up* / *Move down*. The menu has *Save to global library* / *Save to campaign library* (without the quantity), which also **links** the item to the saved entry ([[Library Links#Saving to a library links]]).

## Drag and drop

- An **item file dragged from the sidebar onto a stat sheet's Equipment card** adds an item linked to the file, updating, quantity 1. Dragged into a card index it becomes an item card linked to the file.
- An **item card dragged onto a stat sheet's Equipment card** adds an item **linked and updating** (`file`, `item`, `sync`) with a quantity of 1.
- A **sheet item dragged by its name into a card index** is copied there as a new card (with a link to the library only if it had one, the quantity left behind), and the sheet's item is then **linked to the new card**, updating, keeping its quantity.
- An item dragged from one sheet to another is copied with its link.
- Items cannot be dropped into the library dialog; save them with *Save to library* from the card menu.

See [[Drag and Drop]].
