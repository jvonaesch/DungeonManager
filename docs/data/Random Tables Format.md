---
tags: [data]
---
# Random Tables Format

Back to [[index]] · Part of [[Data Files]] · Code: `src/types/tables.ts` · Shown in [[Random Tables View]]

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
| `name` | string | Shown as the card title. |
| `dice` | string? | Dice notation the table is rolled with, e.g. `2d6`, `1d100`, `1d8+2` ([[Dice Roller#Notation]]). Without it: 1d*n*, one side per row. |
| `outOfRange` | `"reroll"` \| `"nearest"`? | What a roll without a row does: rolled again (`reroll`, the default when missing) or the first / last row (`nearest`). |
| `rows` | Row[] | In roll order: the first row is the lowest possible roll (1 with 1d*n*, 2 with 2d6), the next row one more, and so on. |

### Row

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Unique in the file (keeps the row's place while editing). |
| `text` | string | The entry; for a file entry its label (the file name when added). |
| `table` | string? | The `id` of another table of this file this entry stands for: when a roll lands on the entry, that table is rolled on too ([[Random Tables View#Table entries]]). The link is removed (the entry keeps its text) when that table is removed or the row is copied or moved into another file. |
| `tableFile` | string? | With `table`: the path of another tables file the table is in. Renames and moves of that file are followed; when the file is deleted the link (`tableFile` and `table`) is removed. Links survive the table being moved into another file ([[Random Tables View#Tables in other files]]). |
| `file` | string? | A campaign file this entry stands for (path relative to the campaign root); the entry opens it when clicked. Renames and moves of the file are followed; when the file is deleted the link is removed and the entry keeps its text ([[Documents#Renames and deletions]]). |
| `card` | string? | With `file`: the `id` of a card of that card index ([[Card Index Format]]) the entry stands for. A click opens the file and focuses the card, like a `[[Index#Card]]` link ([[Random Tables View#Card entries]]). Removed together with the file link (*Unlink file*). |

Every row has the same chance. Ranges (e.g. *01–02* on a d100) are not supported yet; see the suggestion in `todo.md`.

The last roll and its highlighted row are not saved: they belong to the open tab ([[Random Tables View#Rolling]]).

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
        { "id": "w3", "text": "Thick morning fog that lifts around noon" }
      ]
    }
  ]
}
```

The example campaign has a longer version as `tables/random-tables.json`.

## Related
- [[Random Tables View]]
- [[Data Files]]
