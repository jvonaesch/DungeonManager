import { z } from 'zod';
import { statSheetSchema, newStatSheet } from './statSheet';
import { initiativeSchema, newInitiative } from './initiative';
import { newParty, partySchema } from './party';

/**
 * Every campaign data file is JSON with a `type` discriminator and a schema `version`.
 * Schemas are zod objects; TypeScript types are inferred from them. Unknown fields are kept (loose objects).
 * See docs/concepts/Data Files.md
 */
export const dataFileSchemas = {
  statSheet: statSheetSchema,
  initiative: initiativeSchema,
  party: partySchema,
} as const;

export type DataFileType = keyof typeof dataFileSchemas;
export type DataFile = z.infer<(typeof dataFileSchemas)[DataFileType]>;

export const dataFileLabels: Record<DataFileType, string> = {
  statSheet: 'Stat Sheet',
  initiative: 'Initiative',
  party: 'Party',
};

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
    return { status: 'unknown', errors: ['No known "type" field (expected "statSheet", "initiative" or "party").'] };
  }
  const result = dataFileSchemas[type as DataFileType].safeParse(json);
  if (result.success) return { status: 'valid', type: type as DataFileType, data: result.data };
  return {
    status: 'invalid',
    type: type as DataFileType,
    errors: result.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`),
  };
}

/** Content of a newly created file of the given type. */
export function newDataFile(type: DataFileType, name: string): DataFile {
  return type === 'statSheet' ? newStatSheet(name) : type === 'party' ? newParty(name) : newInitiative(name);
}

export function serializeDataFile(data: unknown): string {
  return JSON.stringify(data, null, 2) + '\n';
}
