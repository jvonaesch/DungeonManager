---
tags: [ui]
---
# Item Fields

Back to [[index]] · Code: `src/features/items/` (`itemFields.ts`, `ItemFieldBar.tsx`, `itemToFile.ts`) · Schema: `equipmentItemSchema` in `src/types/statSheet.ts` · Shown in the [[Item View]] and on item cards of the [[Card Index View]]

Besides name, notes and pack contents an item has **optional stat fields** and **tags**. Every item has them: items of a stat sheet, item cards, item files ([[Item Format]]) and library items ([[Library#Items]]).

| Field | Example | Icon |
| --- | --- | --- |
| `damage` | *1d8 slashing* | `sword` |
| `armorClass` | *14 + Dex (max 2)*, *+2* (shield) | `shield` |
| `range` | *80/320* | `eye` |
| `rarity` | one of *common, uncommon, rare, very rare, legendary, artifact* | `star` |
| `cost` | *15 gp* | `coin` |
| `weight` | *3 lb.* | `download` |
| `tags` | *martial weapon*, *heavy armor*, *thieves' tools* | `nametag` |

The fields are free text (only the rarity is a choice); an empty field is not stored.

## Editing

In edit mode a row of small **icon buttons** sits next to the pack button (item file) or above the notes (item card), one per field and one for tags. Pressing one adds the field as a **widget**; pressing it again only **hides** the widget (*Hide damage* / *Show damage*): the value stays in the item and is back when the button is pressed again, and view mode still shows it. To delete a value, empty its field. The hidden state is not saved. View mode shows only the fields an item has, as little pills (*Damage 1d8 slashing*) on top of the item, under the name.

**Tags** use the same chip list as the proficiencies and languages of a stat sheet (`TagList`: a round plus button, Enter adds, right-click or × removes). Weapon, armor, gear and tool types go here (*martial weapon*), not into a field *weapon type: martial weapon*.

## Rarity colours the picture frame

A rarity colours the frame of the item's picture (item file and item card) and its pill: common grey, uncommon green, rare blue, very rare purple, legendary orange, artifact gold (`--rarity-*` in `theme.css`, dark and light). An item without a rarity keeps the normal frame.

## Links, the library and the SRD

- The fields are **linked content** like the notes: a synced item shows its source's fields, and editing it writes them to the source ([[Item Links]]). Unlinking keeps what is shown.
- The library keeps them ([[Library#Items]]; the search also finds tags and rarity), and saving or using a library item, dragging an item between a sheet and a card index, or making an item file keeps them.
- **SRD imports set them** ([[SRD Import#Equipment]]): weapons get *damage*, *range* (ranged weapons), armor and shields *armor class*, both *cost* and *weight* and a tag with their kind (*martial melee weapons*); magic items get their *rarity*. The notes keep the rest (properties, mastery, strength requirement, stealth disadvantage) followed by the entry's own text (what the book says about the item, with roll buttons for its dice; also for Open5e magic items), also for *Create item* in the library popup (which closes the popup and opens the new file).

## Making an item file

*Make item file* in the `...` menu (right-click) of an item card and of a stat sheet item creates an [[Item View|item file]] next to the file the item is in, with its name, notes, contents, stat fields and tags, and links the item to it (synced; a link to a library item stays as the fallback, [[Library Links#Fallback to the library]]). The quantity stays with the sheet. The entry is greyed out when the item already links to a file (an item file or a card index; a link to a library item doesn't count). If an item file with the same name already exists, a popup offers **Use that file** (link to it), **Create another file** (a new, numbered file) and **Cancel** (nothing is created or linked).

## On a stat sheet

Rows of a stat sheet's equipment list are one line; the fields and tags an item has (for instance an imported battleaxe's damage and tags) show as read-only pills in the details the row's chevron opens, in view and edit mode. An item with *Damage* can become an attack: [[Stat Sheet View#Attacks from items]]. Editing them happens in the item's own file or card; see [[Item View]].

On an item card of a [[Card Index View|card index]] the stat widgets and the tags share one slightly darker box with rounded corners, the pills in it have the card colour (`.item-fields`, only on the card, not in popups or item files). See [[index]].

**Folding.** Past two rows of pills the rest of an item card's pills is folded: the top of the third row shows under a fade with a small gray *Show more* on it, and clicking it opens the rest in place (not a popup) with the same smooth height transition as the popups (`FoldedFrame` in `ItemFieldBar.tsx`, `useSmoothHeight`); *Show less* closes it. Rows are counted from the real positions of the pills, so it follows the width of the card. Not while editing and not in popups or files.
