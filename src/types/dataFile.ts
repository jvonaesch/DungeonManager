import { z } from 'zod';
import { compactStatSheet, statSheetSchema, newStatSheet, type StatSheet } from './statSheet';
import { initiativeSchema, newInitiative } from './initiative';
import { newParty, partySchema } from './party';
import { newTables, tablesSchema } from './tables';
import { newSpellList, spellListSchema } from './spellList';
import { cardIndexSchema, newCardIndex } from './cardIndex';
import { itemFileSchema, newItemFile } from './item';

/**
 * Every campaign data file is JSON with a `type` discriminator and a schema `version`.
 * Schemas are zod objects; TypeScript types are inferred from them. Unknown fields are kept (loose objects).
 * See docs/concepts/Data Files.md
 */
export const dataFileSchemas = {
  statSheet: statSheetSchema,
  initiative: initiativeSchema,
  party: partySchema,
  tables: tablesSchema,
  spellList: spellListSchema,
  cardIndex: cardIndexSchema,
  item: itemFileSchema,
} as const;

export type DataFileType = keyof typeof dataFileSchemas;

/**
 * Deprecated file types: existing files keep opening and saving, but they are no longer offered when creating files
 * and get no new features; new work goes into the card index. See docs/concepts/Data Files.md#Deprecated types
 */
export const deprecatedDataFileTypes: readonly DataFileType[] = ['tables', 'spellList'];
export type DataFile = z.infer<(typeof dataFileSchemas)[DataFileType]>;

export const dataFileLabels: Record<DataFileType, string> = {
  statSheet: 'Stat Sheet',
  initiative: 'Initiative',
  party: 'Party',
  tables: 'Random Tables',
  spellList: 'Spell List',
  cardIndex: 'Card Index',
  item: 'Item',
};

/** What a new file can be: a JSON data file type, or `text` (a markdown `.md` file, see docs/ui/Text View.md). */
export type NewFileKind = DataFileType | 'text';

export const newFileLabels: Record<NewFileKind, string> = { ...dataFileLabels, text: 'Text' };

export type ParsedFile =
  | { status: 'valid'; type: DataFileType; data: DataFile }
  | { status: 'invalid'; type: DataFileType | null; errors: string[] }
  | { status: 'unknown'; errors: string[] };

/** Parses file text, detects the type from the `type` field and validates it. */
export function parseDataFile(text: string): ParsedFile {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (e) {
    return { status: 'invalid', type: null, errors: [`Not valid JSON: ${(e as Error).message}`] };
  }
  const type = (json as { type?: unknown } | null)?.type;
  if (typeof type !== 'string' || !(type in dataFileSchemas)) {
    return {
      status: 'unknown',
      errors: [
        'No known "type" field (expected "statSheet", "initiative", "party", "tables", "spellList", "cardIndex" or "item").',
      ],
    };
  }
  const result = dataFileSchemas[type as DataFileType].safeParse(json);
  if (result.success) return { status: 'valid', type: type as DataFileType, data: result.data };
  return {
    status: 'invalid',
    type: type as DataFileType,
    errors: result.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`),
  };
}

/** Makes new stat sheets; the open campaign's game system replaces it (see systems/campaignSystem.ts). */
let statSheetFactory: (name: string) => StatSheet = newStatSheet;

export function setStatSheetFactory(factory: (name: string) => StatSheet): void {
  statSheetFactory = factory;
}

/** Content of a newly created file of the given type. */
export function newDataFile(type: DataFileType, name: string): DataFile {
  switch (type) {
    case 'statSheet':
      return statSheetFactory(name);
    case 'party':
      return newParty(name);
    case 'tables':
      return newTables(name);
    case 'spellList':
      return newSpellList(name);
    case 'cardIndex':
      return newCardIndex(name);
    case 'item':
      return newItemFile(name);
    default:
      return newInitiative(name);
  }
}

export function serializeDataFile(data: unknown): string {
  const compact =
    (data as { type?: unknown } | null)?.type === 'statSheet' ? compactStatSheet(data as StatSheet) : data;
  return JSON.stringify(compact, null, 2) + '\n';
}
