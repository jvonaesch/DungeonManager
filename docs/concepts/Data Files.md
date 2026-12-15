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
| `type` | `"statSheet"` \| `"initiative"` \| `"party"` \| `"tables"` \| `"spellList"` \| `"cardIndex"` \| `"item"` | Which data file type this is; decides which view opens it. |
| `version` | number | Schema version of that type, for future migrations. Currently `1`. |

- File extension: `.json`. The sidebar hides the extension.
- **Markdown notes** (`.md`) live in the same campaign folder but are not data files: free text without `type` or schema, shown in the [[Text View]].
- Paths inside files (portraits, links to stat sheets) are **relative to the campaign root** and use `/`.
- Unknown fields must be preserved when saving, so that newer app versions or other tools don't lose data.

## Validation

Each type has a **zod schema** in `src/types/` (`statSheetSchema`, `initiativeSchema`, `partySchema`, `tablesSchema`); the TypeScript types are inferred from them. Objects use `z.looseObject`, so unknown fields pass through and are kept.

`parseDataFile(text)` in `dataFile.ts` returns one of:

| Result | Meaning |
| --- | --- |
| `valid` | Known `type`, matches its schema. |
| `invalid` | Broken JSON (`type: null`) or a known `type` with schema problems; lists the problems with their paths. |
| `unknown` | Valid JSON without a known `type`; the app opens it as plain JSON. |

`newDataFile(type, name)` creates a valid empty file, `serializeDataFile()` writes it with 2-space indentation and a trailing newline. See [[Documents]] for when files are validated and saved.

## Data file types

| `type` | Format | Default view |
| --- | --- | --- |
| `statSheet` | [[Stat Sheet Format]] | [[Stat Sheet View]] |
| `initiative` | [[Initiative Format]] | [[Initiative View]] |
| `party` | [[Party Format]] | [[Party View]] |
| `tables` (deprecated) | [[Random Tables Format]] | [[Random Tables View]] |
| `spellList` (deprecated) | [[Spell List Format]] | [[Spell List View]] |
| `cardIndex` | [[Card Index Format]] | [[Card Index View]] |
| `item` | [[Item Format]] | [[Item View]] |

## Adding a new type

1. Add a zod schema file in `src/types/` with `type: z.literal('…')` and `version`.
2. Register it in `dataFileSchemas`, `dataFileLabels` and `newDataFile()` in `dataFile.ts`.
3. Add a feature folder with its view, and wire it into `DocumentPanel.tsx`, the tile menu (`TileMenu.tsx`), the new-file menu (`actions.ts`, `FileTree.tsx`) and, if it gets one, the toolbar (`Toolbar.tsx`, `namedFiles.ts`).
4. Document the format in `docs/data/` and the view in `docs/ui/`, and link them here.

## Related
- [[Campaign Vault]]

## Deprecated types

`tables` ([[Random Tables Format]]) and `spellList` ([[Spell List Format]]) files are **deprecated**: existing files keep opening, saving and linking, but they are not offered when creating files and **get no new features**. Hold tables and spells in a [[Card Index Format|card index]] (`table` and `spell` cards) instead. The list lives in `deprecatedDataFileTypes` (`src/types/dataFile.ts`). The example campaign's random tables are a card index (`cards/random-tables.json`).
