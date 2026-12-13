import { z } from 'zod';

/**
 * Random Tables: a file of roll tables. Each table is rolled on with one die that has as many sides as the
 * table has rows (1d<n>) or with dice of its own, and the rolled row is highlighted. See docs/data/Random Tables Format.md
 */
export const tableRowSchema = z.looseObject({
  id: z.string(),
  text: z.string(),
  /** A campaign file (path relative to the campaign root) this entry stands for, e.g. a stat sheet; clickable. */
  file: z.string().optional(),
  /**
   * With `file`: the id of a card of that file (a card index) the entry stands for. A click opens the file and
   * focuses the card, like a `[[Cards#Card]]` link.
   */
  card: z.string().optional(),
  /**
   * The id of another table of the same file this entry stands for: when a roll lands on the entry, that table is
   * rolled on too.
   */
  table: z.string().optional(),
  /**
   * With `table`: the path of another tables file (relative to the campaign root) the table is in. Renames and moves of
   * that file are followed like any file reference; a table that is moved into another file keeps its links.
   */
  tableFile: z.string().optional(),
});
export type TableRow = z.infer<typeof tableRowSchema>;

export const rollTableSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  /**
   * Dice notation the table is rolled with (e.g. `2d6`, `1d100`, `1d8+2`); without it one die with a side per row
   * (1d<n>). The first row is the lowest possible roll.
   */
  dice: z.string().optional(),
  /** A roll without a row is rolled again (`reroll`, the default) or lands on the first / last row (`nearest`). */
  outOfRange: z.enum(['reroll', 'nearest']).optional(),
  /** In roll order: the lowest possible roll is the first row. */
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
