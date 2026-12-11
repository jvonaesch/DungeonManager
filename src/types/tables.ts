import { z } from 'zod';

/**
 * Tables (experimental): a file of roll tables. Each table is rolled on with one die that has as many sides as the
 * table has rows (1d<n>), and the rolled row is highlighted. See docs/data/Tables Format.md
 */
export const tableRowSchema = z.looseObject({
  id: z.string(),
  text: z.string(),
  /** A campaign file (path relative to the campaign root) this entry stands for, e.g. a stat sheet; clickable. */
  file: z.string().optional(),
});
export type TableRow = z.infer<typeof tableRowSchema>;

export const rollTableSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  /** In roll order: a roll of 1 is the first row. */
  rows: z.array(tableRowSchema),
});
export type RollTable = z.infer<typeof rollTableSchema>;

export const tablesSchema = z.looseObject({
  type: z.literal('tables'),
  version: z.literal(1),
  name: z.string(),
  /** In display order. */
  tables: z.array(rollTableSchema),
});
export type Tables = z.infer<typeof tablesSchema>;

export function newTables(name: string): Tables {
  return { type: 'tables', version: 1, name, tables: [] };
}
