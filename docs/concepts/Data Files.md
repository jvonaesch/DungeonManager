---
tags: [concept, data]
---
# Data Files

Back to [[index]] · Code: `src/types/dataFile.ts`

All campaign content is stored as **JSON files** inside the [[Campaign Vault]].

## Common rules

Every data file is a JSON object with two required fields:

| Field | Type | Meaning |
| --- | --- | --- |
| `type` | `"statSheet"` \| `"initiative"` | Which data file type this is; decides which view opens it. |
| `version` | number | Schema version of that type, for future migrations. Currently `1`. |

- File extension: `.json`. The sidebar hides the extension.
- Paths inside files (portraits, links to stat sheets) are **relative to the campaign root** and use `/`.
- Unknown fields must be preserved when saving, so that newer app versions or other tools don't lose data.

## Data file types

| `type` | Format | Default view |
| --- | --- | --- |
| `statSheet` | [[Stat Sheet Format]] | [[Stat Sheet View]] |
| `initiative` | [[Initiative Format]] | [[Initiative View]] |

## Adding a new type

1. Add a type file in `src/types/` extending `DataFileBase`.
2. Add it to `DataFileType` in `dataFile.ts`.
3. Add a feature folder with its view.
4. Document the format in `docs/data/` and the view in `docs/ui/`, and link them here.

## Related
- [[Campaign Vault]]
