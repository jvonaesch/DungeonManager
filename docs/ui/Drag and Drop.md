---
tags: [ui]
---
# Drag and Drop

Back to [[index]] · Code: `src/features/workspace/dropIntoFile.ts`, `src/features/stat-sheet/sheetDrop.ts`, `src/features/stat-sheet/useSheetBodyDrop.ts`, `src/features/library/libraryDrag.ts`, `src/features/srd/srdDrag.ts`, `src/features/srd/srdDrop.ts`

How things are dragged and what takes them. The rule: **a drag carries the thing itself, not the element that shows it.** A library entry (stat sheet, item, feature, spell, table), the content of a card (by its type: feature, item, spell, table, stat sheet) or a data item (an attack, a proficiency chip) is put into the drag data as JSON under a type of its own (`FEATURE_DRAG_TYPE`, `ITEM_DRAG_TYPE`, `SPELL_DRAG_TYPE`, `TABLE_DRAG_TYPE`, `ATTACK_DRAG_TYPE`, `TAG_DRAG_TYPE`, the library and SRD types, …); every target decides by those types what it takes. Entries dragged out of a library carry their library link, so the copy is linked.

## What takes what

A file, or a section of a file, takes the kinds it holds (`takesDrops()` in `dropIntoFile.ts`; a file that can't hold what was dropped says so):

| Target | Takes |
| --- | --- |
| Stat sheet | features (*Features & Traits*), items (*Equipment*; also *Attacks*, where an item with damage becomes an attack), spells (*Spellcasting*), attacks (*Attacks*), proficiency chips (*Proficiencies & Languages*) |
| Card index | files, stat sheets, party members, features, items, spells, tables |
| Spell list | spells |
| Tables file | tables |
| Initiative, party | stat sheets, party members, files |

Dropped on a **section** (the card of the sheet), only that section's own kind is taken; the section keeps its special handling (attacks outlined red, healing actions green, reordering). Dropped on the **body** of a stat sheet (anywhere on it that is not a section that takes the drag), or on its **file in the sidebar or its tab**, the thing goes into the section of its own kind: a sword goes into the equipment, not the attacks.

## Hover frames

Dragging something a stat sheet has a section for over the sheet outlines (dashed, blue) the sections that take it: `data-drag-kinds` on the sheet and `data-accepts` on each card (`stat-sheet.css`). Over a section that takes the drag only that section is outlined (the one that holds the same kind of data: over the equipment an item is outlined there, over the attacks it is the attacks, red); over the body every section that would take it is outlined, e.g. both equipment and attacks for an item. A drag that started in the sheet itself (reordering) never outlines the body.

## Public content (SRD, Open5e)

Search results of the SRD are dragged as `SRD_DRAG_TYPE` (and, for features, spells and equipment, as the library types too). **What they become follows the setting *Dragging SRD entries into files*** (Settings > Files, `srdDrop`), wherever they are dropped: a card index, a stat sheet (body, any section except the attacks, its sidebar row or tab) or a spell list. *Ask* opens the popup (`SrdDropDialog`) with the choices that exist for the kind and the switch *Always do this*; the choices are *Store in the file* (a card, or a feature, item or spell of the sheet, not linked), *Create a file* (items, creatures: the entry links to the new file) and *Save to the campaign library and link*. `srdThing()` makes the plain thing for stat sheets, `dropSrdEntry()` the card for a card index. In the sidebar's file tree, equipment, spells and creatures dropped on a folder become unlinked local files (see [[Library#Dragging entries]]).

## Tests

`sheetDrop.test.ts` (kinds and sections), `dropIntoFile.test.ts` (sidebar and tab drops, SRD choice), `StatSheetView.test.tsx` (body frames and drop).

## Related

[[Library]], [[SRD Import]], [[Stat Sheet View]], [[Card Index View]], [[Window Layout]], [[Settings]]
