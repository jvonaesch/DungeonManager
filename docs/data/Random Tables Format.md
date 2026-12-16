---
tags: [data]
---
# Random Tables Format

Back to [[index]] · Part of [[Data Files]] · Code: `src/types/tables.ts` · Shown in [[Random Tables View]]

**Deprecated:** this file type still opens and saves, but it is no longer offered when creating files and gets no new features. Use *table* cards in a [[Card Index Format|card index]] instead (the fields of a table are the same).

A Random Tables file holds several **roll tables**. Each table is rolled on with one die that has as many sides as the table has rows (1d*n*), so a roll of 1 is the first row, or with dice of its own (`dice`), where the first row is the lowest possible roll. `type` is `"tables"`, `version` is `1`.

## Fields

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | E.g. "Random Tables". |
| `tables` | Table[] | In display order. |

### Table

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Unique in the file. |
| `name` | string | Shown as the card title, as **inline markdown** (strikethrough, links; typed as plain text). |
| `dice` | string? | Dice notation the table is rolled with, e.g. `2d6`, `1d100`, `1d8+2` ([[Dice Roller#Notation]]). Without it: 1d*n*, one side per row. |
| `outOfRange` | `"reroll"` \| `"nearest"`? | What a roll without a row does: rolled again (`reroll`, the default when missing) or the first / last row (`nearest`). |
| `rows` | Row[] | In roll order: the first row is the lowest possible roll (1 with 1d*n*, 2 with 2d6), the next row one more, and so on. |
| `link` | `{ library? \| global?, sync? }`? | Only on `table` cards of a [[Card Index Format|card index]]: the library table (by name) the card is linked to; with `sync` it shows that table's name, die and rows ([[Library Links#Random tables]]). |

### Row

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Unique in the file (keeps the row's place while editing). |
| `text` | string | The entry, as **inline markdown** ([[Markdown Fields#Inline fields]]). An entry whose whole text is a single link to a file of the campaign (`[[Goblin]]`, `[[Goblin|the boss]]`, `[the boss](creatures/goblin.json)`) *is* a link: it opens that file, and with `#` the card or table in it (`[[Cards#Fireball|Fireball]]`, `[[Other tables#Weather]]`, and `[[#Weather]]` for a table of this file). Clicking it opens or shows the target, its table icon rolls it ([[Random Tables View#File entries]]). Renames and moves of files, cards and tables are followed like links in texts ([[Documents#Renames and deletions]]). |

Older files linked entries with the four fields `file`, `card`, `table` and `tableFile` instead; see [[#Older files]].

Every row has the same chance. Ranges (e.g. *01–02* on a d100) are not supported yet; see the suggestion in `todo.md`.

The last roll and its highlighted row are not saved: they belong to the open tab ([[Random Tables View#Rolling]]).

## Older files

Before entries were markdown, a row linked with fields: `file` (a campaign file), `card` (with `file`: the id of a card of that card index), `table` (the id of a table of this file, or with `tableFile` of another tables file) and `tableFile`. When such a file is opened its rows are **migrated**: each link is written into the row's `text` as a link (`[[File|label]]`, `[[Cards#Card name|label]]`, `[[#Table name|label]]`, `[[Other file#Table name|label]]`; the names of cards and of tables in other files are read from those files) and the fields are removed, and the file is saved if the campaign is writable (`migrateTables()` in `legacyLinks.ts`, tested in `legacyLinks.test.ts`). A link whose card or table is gone keeps the file link, or the plain label. The fields stay in the schema (`tableRowSchema`) only so that old files can be read.

## Example

```json
{
  "type": "tables",
  "version": 1,
  "name": "Random Tables",
  "tables": [
    {
      "id": "weather",
      "name": "Weather on the road",
      "rows": [
        { "id": "w1", "text": "Clear skies and a warm breeze" },
        { "id": "w2", "text": "Light drizzle; the road turns to mud by evening" },
        { "id": "w3", "text": "Thick morning fog that lifts around noon" },
        { "id": "w4", "text": "A **storm** breaks" },
        { "id": "w5", "text": "[[#Storm effects|Storm brewing: roll on the storm table]]" }
      ]
    },
    {
      "id": "storm",
      "name": "Storm effects",
      "rows": [
        { "id": "s1", "text": "Lightning strikes the tallest tree" },
        { "id": "s2", "text": "Hail the size of fists" }
      ]
    }
  ]
}
```

In the example, the last weather row is a link to the second table (a linked entry). The example campaign has a longer version as the card index `cards/random-tables.json` (the same tables as `table` cards).

## Related
- [[Random Tables View]]
- [[Data Files]]
