---
tags: [ui]
---
# Item View

Back to [[index]] · Code: `src/features/items/ItemFileView.tsx` · Format: [[Item Format]]

The view of an **Item file** (icon `bag`, see [[Icons]]): the item's name, its notes as markdown and the contents of a pack. It looks like an item card of the [[Card Index View]].

- **New item**: toolbar button (`bag`) and *New Item* in the sidebar's *New file* menu ([[Window Layout]]). *Add from library → Item from library…* / *Item from SRD…* create an item file from a [[Library|library]] item (name asked first) or an SRD equipment / magic item ([[Window Layout#Add from library]]).
- **View / Edit** in the tile menu: edit mode makes the name (the title, which renames the file with the *Rename files with their documents* setting, [[Documents#Document titles]]) and the notes editable.
- **Item options** (`...` or `link` button): the link options of [[Item Links]], for the file itself: link it to a library item, update from or keep its own copy, open the source, unlink. A synced item file shows its source's content and edits are written to that source, with the same red hint as on item cards; a missing source decouples it.
- **Embeds and links**: `[[Lantern]]` finds the file in the autocomplete like any data file, and `![[items/lantern]]` embeds the item read-only ([[Text View]]).

## Using an item file

- **Drag it from the sidebar into a card index**: adds an item card linked to the file and updating from it.
- **Drag it onto a stat sheet's Equipment card**: adds an item that links to the file with a quantity of 1. Its description comes from the file, its name is a link that opens the file, and the quantity stays the sheet's own. Hierarchy, *Updates from the item file* and unlinking work as in [[Item Links]].
- A card index card or sheet item dragged between files keeps its link to the item file (Ctrl / Cmd copies where the drag moves, [[Drag and Drop]]).
