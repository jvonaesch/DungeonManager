---
tags: [ui]
---
# Item View

Back to [[index]] · Code: `src/features/items/ItemFileView.tsx` · Format: [[Item Format]]

The view of an **Item file** (icon `chest`, see [[Icons]]). From top to bottom: the **link options**, the **picture** (a `chest` icon on the picture background when there is none, instead of an initial) and name, the **description** (the main body of the page) and the **pack contents**.

- **New item**: toolbar button (`chest`) and *New Item* in the sidebar's *New file* menu ([[Window Layout]]). *Add from library → Item from library…* creates an item file from a [[Library|library]] item (name asked first); the popup's *Search the SRD* switch picks SRD equipment / magic items instead ([[Window Layout#Add from library]]).
- **Opens in edit mode** like a text ([[Text View]]); *View* in the tile menu shows the rendered description. Edit mode makes the name (the title, which renames the file with the *Rename files with their documents* setting, [[Documents#Document titles]]), the description, the picture and the pack contents editable.
- **Bookmark**: next to the *Item* label under the name, in view and edit mode (`SaveToLibraryButton`, also in read-only campaigns for the global library). Its menu has *Save to global library* / *Save to campaign library* (*Update in …* when the library already has an item with that name); the item is saved as name, description and pack contents ([[Library#Items]]). A file without a link links itself to the library entry it was saved as (synced, like an item card), when the campaign is writable.
- **Link options** (row of buttons at the top, writable campaigns): the options of [[Item Links]] for the file itself: link it to a library item, update from or keep its own copy, open the source, unlink. A synced item file shows its source's content and edits are written to that source; a missing source decouples it. View mode shows the same row, but its buttons are disabled.
- **Description**: the markdown editor of the [[Text View]] (live preview, `[[` autocomplete) fills the page, so right-clicking in it gives the same options as when editing a text: *Insert table*, *Cut*, *Copy* and *Paste* with icons ([[Text View#Live editing]]).
- **Picture** (optional): the same element as the portrait of a [[Stat Sheet View#Portrait|stat sheet]] (`PortraitField.tsx` / `PortraitButton.tsx`): a button showing the image (view mode enlarges it), in edit mode choosing, replacing and removing the image, which is stored in the campaign's `portraits/` folder and referenced by the `picture` field ([[Item Format]]). View mode keeps the same picture slot, without choosing or removing. On phones it is the full-width banner of the [[Stat Sheet View#Portrait banner|portrait banner]] (maximized).
- **View mode looks like edit mode**: same layout (link row, picture and name, description area, pack contents), just read-only: no editor, no add / remove buttons, fields shown as plain text.
- **Pack button**: a `pack` icon button next to the bookmark toggles whether the item is a pack; the *Pack contents* section at the bottom only shows while it is on. An item that already has contents counts as a pack. Turning it off with contents asks for confirmation and then deletes the contents (declining keeps them); an empty pack that is switched on is not saved, so it is off again after reopening. The button only works in edit mode.
- **Stat fields and tags**: the icon buttons after the pack button add damage, armor class, range, rarity, cost, weight and tags; they show as pills under the name, and the rarity colours the picture frame ([[Item Fields]]).
- **Making an item file** from an item card or a sheet item: *Make item file* in its menu ([[Item Fields#Making an item file]]).
- **Pack contents**: an item can hold other items (a custom pack). In edit mode each row has a quantity, a name and a remove button; *Add item* adds a row and *Add from SRD* picks an SRD item ([[SRD Import#Equipment]]). A stat sheet item that links to the file can then be **unpacked** from its `...` menu like an SRD pack ([[Stat Sheet View#Equipment]]): it is replaced by the contents, adding to quantities already there. Contents are linked content like the notes, so a synced item shows its source's.
- **Embeds and links**: `[[Lantern]]` finds the file in the autocomplete like any data file, and `![[items/lantern]]` embeds the item read-only ([[Text View]]).

## Using an item file

- **Drag it from the sidebar into a card index**: adds an item card linked to the file and updating from it.
- **Drag it onto a stat sheet's Equipment card**: adds an item that links to the file with a quantity of 1. Its description comes from the file, its name is a link that opens the file, and the quantity stays the sheet's own. Hierarchy, *Updates from the item file* and unlinking work as in [[Item Links]].
- A card index card or sheet item dragged between files keeps its link to the item file (Ctrl / Cmd copies where the drag moves, [[Drag and Drop]]).
