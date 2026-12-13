---
tags: [ui]
---
# Drag and Drop

Back to [[index]] · Code: `src/features/workspace/dragCopy.ts`

## Ctrl / Cmd copies instead of moving

Wherever a drag **moves by default**, holding **Ctrl** (**Cmd** on a Mac) while dropping copies instead, and the cursor shows the copy symbol. Drags that already copy ignore the key.

| Drag | Without the key | With Ctrl / Cmd |
| --- | --- | --- |
| Files and folders in the sidebar tree, onto a folder or the empty tree | moved | copied (named like a paste, "name copy") |
| Item card onto a stat sheet's Equipment (added linked to the card), sheet item into a card index (copied; the sheet item then links to the new card) | copied, linked | same |
| Item file from the sidebar onto a stat sheet's Equipment or into a card index | copied (an item linked to the file) | same |
| Card (random table, spell, feature, item, stat sheet) between card indexes | moved (the source removes it) | copied, the source keeps it |
| Table, spell, row between tables files / spell lists / card indexes | moved | copied |
| Card, table or row inside one file (reordering) | moved | a duplicate is added next to the card it was dropped on |
| Feature or spell of a stat sheet dropped on another row of the same sheet | reordered | duplicated (a spell becomes an own, unlinked copy) |

Not affected: dragging a stat sheet into an initiative or party, a spell list spell onto a stat sheet, and a stat sheet spell into a spell list (these always copy); initiative rows and party members (reordering only for now).

## How it works

`onDragOver` sets the drop effect with `moveOrCopy(e)`; the drop handlers read it back with `droppedAsCopy(dataTransfer)`. A copy skips the "moved out" mark (`markRowMovedOut`, `markTableMovedOut`, `markSpellMovedOut`, the card index set) that makes the source remove the item when the drag ends.

## Related
- [[Window Layout]]
- [[Random Tables View]]
- [[Spell List View]]
- [[Card Index View]]
- [[Stat Sheet View]]
- [[Item View]]
