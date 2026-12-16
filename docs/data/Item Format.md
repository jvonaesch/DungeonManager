---
tags: [data]
---
# Item Format

Back to [[index]] · Part of [[Data Files]] · Code: `src/types/item.ts` · Shown in [[Item View]]

An **Item** file is one item of the campaign: a sword, a rope, an explorer's pack. It is the file form of an item card ([[Card Index Format]]) and of an equipment item of a [[Stat Sheet Format|stat sheet]], without the quantity (only stat sheets count items). `type` is `"item"`, `version` is `1`.

## Fields

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | Inline markdown like other item names. |
| `notes` | string? | The description, full markdown. |
| `contents` | `{ name, quantity }[]`? | What an equipment pack holds; a stat sheet item linking to the file can be unpacked into these. |
| `damage`, `armorClass`, `range`, `cost`, `weight` | string? | Optional stat fields, free text ([[Item Fields]]); linked content like `notes`. |
| `rarity` | string? | One of *common, uncommon, rare, very rare, legendary, artifact*; colours the picture frame ([[Item Fields]]). |
| `tags` | string[]? | Short labels like a sheet's proficiencies (*martial weapon*, *heavy armor*). |
| `picture` | string? | Path of an image in the campaign folder (stored under `portraits/` like a stat sheet's `portrait`); not part of what links copy. |
| `link` | `ItemLink`? | The item file itself can follow a library item, an item card or another item file ([[Item Links]]). |

```json
{
  "type": "item",
  "version": 1,
  "name": "Lantern",
  "notes": "Burns for six hours on one flask of oil."
}
```

## Linking to an item file

Other items follow an item file with the link `{ "file": "items/lantern.json", "sync": true }` (a `file` without `item`; with `item` it points at a card of a card index). The sheet item or card then shows the file's name, notes, contents, stat fields and tags, and keeps its own quantity ([[Item Links]]). The `file` follows renames and moves of the item file and loses it when the file is deleted ([[Documents#Renames and deletions]]).
