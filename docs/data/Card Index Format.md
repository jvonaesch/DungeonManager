---
tags: [data]
---
# Card Index Format

Back to [[index]] · Part of [[Data Files]] · Code: `src/types/cardIndex.ts` · Shown in [[Card Index View]]

A Card Index file is **one list of cards of any kind**: roll tables, spells, features, items, stat sheets, pictures and previews of any other file. It follows the design of the [[Spell List Format]] and the [[Random Tables Format]] (a file, then one card per entry, in display order) and holds both side by side. `type` is `"cardIndex"`, `version` is `1`.

## Fields

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | E.g. "Dungeon odds and ends". |
| `cards` | Card[] | In display order. |

### Card

Every card has an `id` (unique in the file; ids of all kinds share one space) and a `kind` that says which other fields it has. The fields of a kind are those of the same thing elsewhere, so cards can move between the files without conversion:

| `kind` | Fields | Same as |
| --- | --- | --- |
| `table` | `name`, `rows`, `dice`, `outOfRange` | a table of a [[Random Tables Format|Random Tables]] file |
| `spell` | `name`, `level`, `description`, `damage`, casting details, `concentration`, `link` | a spell of a [[Spell List Format|Spell List]] file; `link` as in [[Spell Links]] |
| `feature` | `name`, `description`, `source`, `link` | a feature of a [[Stat Sheet Format|stat sheet]]; `link` as in [[Feature Links]] |
| `item` | `name`, `notes`, `contents`, the stat fields and `tags` ([[Item Fields]]), `link` | an equipment item of a stat sheet, **without `quantity`**: only stat sheets count items (a `quantity` in an older file is ignored and dropped when the item is copied onto a sheet or the library); `link` as in [[Item Links]] |
| `stat` | `file`, `name` | a link to a stat sheet file (like a member of a [[Party Format|party]]); `name` is the sheet's name as last seen |
| `picture` | `file`, `name`, `caption` | an image file of the campaign (any picture type) shown at full width; `name` is the title (the file's name when it was added), `caption` an optional inline markdown line under the image |
| `file` | `file`, `name`, `heading` | a preview of any other file of the campaign (text, initiative, party, tables, ...); `name` is the file's name as last seen; the optional `heading` narrows it to a heading of a text or one table, spell or card of the file, like `![[File#Heading]]` |

A `picture` card keeps no copy of the image; its `file` follows renames and moves of the image and is removed when it is deleted (the card then says the picture file is missing). A `stat` card keeps no copy of the sheet: the card shows the sheet's current values. Its `file` follows renames and moves of the sheet and is removed when the sheet is deleted (the card then says so).

```json
{
  "type": "cardIndex",
  "version": 1,
  "name": "Odds and ends",
  "cards": [
    { "kind": "feature", "id": "feature-a1b2c3", "name": "Darkvision", "description": "See in the dark.", "source": "Elf" },
    { "kind": "item", "id": "item-d4e5f6", "name": "Rope", "notes": "Hempen, 50 ft" },
    { "kind": "spell", "id": "spell-a7b8c9", "name": "Shield", "level": 1 },
    { "kind": "table", "id": "table-0a1b2c", "name": "Loot", "rows": [{ "id": "row-3d4e5f", "text": "A coin" }] },
    { "kind": "stat", "id": "stat-6a7b8c", "name": "Goblin", "file": "creatures/goblin.json" },
    { "kind": "file", "id": "file-1a2b3c", "name": "DM Summary", "file": "DM Summary.md" }
  ]
}
```

Entries that link to **another table of the same file** (`[[#Table]]`) are not supported inside a card index, because a card is drawn as a one-table file; entries linking to a table in a *Random Tables* file (`[[File#Table]]`), to cards of an index and to campaign files work as usual. Older table cards with link fields are migrated when they are opened ([[Random Tables Format#Older files]]); links to other tables of the same index in them become plain text.
