---
tags: [data]
status: experimental
---
# Tables Format

Back to [[index]] · Part of [[Data Files]] · Code: `src/types/tables.ts` · Shown in [[Tables View]]

> [!warning] Experimental
> This file type is new and may still change. Files written now will keep opening, but fields may be added.

A Tables file holds several **roll tables**. Each table is rolled on with one die that has as many sides as the table has rows (1d*n*), so a roll of 1 is the first row. `type` is `"tables"`, `version` is `1`.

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
| `rows` | Row[] | In roll order: the *k*-th row is what a roll of *k* gives. |

### Row

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Unique in the file (keeps the row's place while editing). |
| `text` | string | The entry; for a file entry its label (the file name when added). |
| `file` | string? | A campaign file this entry stands for (path relative to the campaign root); the entry opens it when clicked. Renames and moves of the file are followed; when the file is deleted the link is removed and the entry keeps its text ([[Documents#Renames and deletions]]). |

Every row has the same chance. Ranges (e.g. *01–02* on a d100) are not supported yet; see the suggestion in `todo.md`.

The last roll and its highlighted row are not saved: they belong to the open tab ([[Tables View#Rolling]]).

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
- [[Tables View]]
- [[Data Files]]
