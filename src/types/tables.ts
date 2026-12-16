import { z } from 'zod';

/**
 * Random Tables (DEPRECATED, no new features: use the table cards of a card index): a file of roll tables. Each table is rolled on with one die that has as many sides as the
 * table has rows (1d<n>) or with dice of its own, and the rolled row is highlighted. See docs/data/Random Tables Format.md
 */
export const tableRowSchema = z.looseObject({
  id: z.string(),
  /**
   * The entry, as inline markdown. An entry whose whole text is one link to a campaign file (`[[Goblin]]`,
   * `[[Spells#Fireball|Fireball]]`, `[[#Other table]]`) stands for that file, card or table of it.
   */
  text: z.string(),
  /**
   * Older files linked entries with the four fields below; they are turned into links in `text` when the file is
   * opened (`migrateTables()`) and are not written any more. `file`: a campaign file the entry stood for; `card`: the
   * id of a card of it; `table`: the id of a table (of this file, or of `tableFile`); `tableFile`: the tables file.
   */
  file: z.string().optional(),
  card: z.string().optional(),
  table: z.string().optional(),
  tableFile: z.string().optional(),
});
export type TableRow = z.infer<typeof tableRowSchema>;

/**
 * Where a table card of a card index comes from: a table of the campaign library (`library`) or the global library
 * (`global`), by name. `sync`: the card shows the content of that table (name, die, rows) instead of its own copy.
 * See docs/ui/Library Links.md#Random tables
 */
export const tableLinkSchema = z.object({
  library: z.string().optional(),
  global: z.string().optional(),
  sync: z.boolean().optional(),
});
export type TableLink = z.infer<typeof tableLinkSchema>;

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
  /** Set for table cards that are linked to a library table. */
  link: tableLinkSchema.optional(),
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
