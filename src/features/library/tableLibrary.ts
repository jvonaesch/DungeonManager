import { z } from 'zod';
import type { RollTable, Tables } from '../../types/tables';
import { copyTable } from '../tables/tableEdits';
import { entryLabel, isLinked } from '../tables/rowLink';
import { diceLabel, tableDice } from '../tables/tableDice';
import { createLibraryStore, libraryHelpers, type LibraryConfig } from './libraryStore';

/**
 * Random table library: roll tables saved for re-use in other tables files, with a campaign and a global library
 * like the other kinds. A library table keeps its name and the text of its rows, in roll order.
 * See docs/ui/Library.md#Random tables
 */
export const TABLE_LIBRARY_FILE = '.dungeon-manager/table-library.json';

export const libraryTableSchema = z.object({
  name: z.string(),
  /** The table's own die and what a roll without a row does, as in the tables file. */
  dice: z.string().optional(),
  outOfRange: z.enum(['reroll', 'nearest']).optional(),
  rows: z.array(z.object({ text: z.string() })),
});
/** A roll table in the library: no ids and no file links, only the name, its die and the text of each row. */
export type LibraryTable = z.infer<typeof libraryTableSchema>;

/**
 * A table as a library entry: the name trimmed, ids dropped and every row reduced to its text. Entries that are a
 * link to a file keep their label but not the link, since the file belongs to one campaign folder.
 */
export function toLibraryTable(table: LibraryTable): LibraryTable {
  return {
    name: table.name.trim(),
    ...(table.dice ? { dice: table.dice } : {}),
    ...(table.dice && table.outOfRange ? { outOfRange: table.outOfRange } : {}),
    rows: table.rows.map((r) => ({ text: isLinked(r.text) ? entryLabel(r.text) : r.text })),
  };
}

/** "1d6 · 6 rows", or with a die of its own "2d6 · 11 rows" */
export function tableSummary(table: LibraryTable): string {
  const n = table.rows.length;
  const rows = n === 1 ? '1 row' : `${n} rows`;
  const asTable = { id: '', ...table, rows: table.rows.map((r) => ({ id: '', text: r.text })) };
  return tableDice(asTable) ? `${diceLabel(asTable)} · ${rows}` : rows;
}

/** A library table as a table of `file`, with fresh ids that are unique there. */
export function fromLibraryTable(file: Tables, entry: LibraryTable): RollTable {
  return copyTable(file, {
    id: '',
    name: entry.name,
    ...(entry.dice ? { dice: entry.dice } : {}),
    ...(entry.dice && entry.outOfRange ? { outOfRange: entry.outOfRange } : {}),
    rows: entry.rows.map((r) => ({ id: '', text: r.text })),
  });
}

const config: LibraryConfig<LibraryTable> = {
  file: TABLE_LIBRARY_FILE,
  itemsKey: 'tables',
  storageName: 'dm-table-library',
  noun: 'table',
  schema: libraryTableSchema,
  normalize: toLibraryTable,
  searchText: (t) => `${t.name} ${t.rows.map((r) => r.text).join(' ')}`,
  // A library table is copied into a tables file, which holds everything it needs.
  copyOnUse: false,
};

const helpers = libraryHelpers(config);
export const upsertTable = helpers.upsert;
export const hasTable = helpers.has;
/** Tables whose name or rows contain every word of the query. */
export const searchTables = helpers.search;
export const parseTableLibrary = helpers.parse;
export const serializeTableLibrary = helpers.serialize;

export const useTableLibrary = createLibraryStore(config);
