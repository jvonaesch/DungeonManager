import type { TableRow, Tables } from '../../types/tables';
import { displayName } from '../campaign/fs/paths';
import { loadCardIndexFile, loadTablesFile } from './remoteTable';
import { fileLinkText, plainLabel, sameFileTableText } from './rowLink';

/**
 * Entries of random tables used to link with the fields `file`, `card`, `table` and `tableFile`; now the link is the
 * markdown text of the entry ([[Random Tables Format#Row]]). This turns the old fields into links in the text, when
 * a file is opened (and saved, if it is writable). Names of cards and of tables in other files are read from those
 * files first (`loadLegacyNames`). See docs/data/Random Tables Format.md#Older files
 */

/** Names of the cards and tables that old links name by id, by file and id. */
export type LegacyNames = Map<string, string>;

const key = (file: string, id: string) => `${file}\n${id}`;

/** Whether any entry of the file still links with the old fields. */
export function hasLegacyLinks(file: Tables): boolean {
  return file.tables.some((t) => t.rows.some(isLegacyRow));
}

const isLegacyRow = (r: TableRow) => !!(r.file || r.card || r.table || r.tableFile);

/** Reads the names of the cards and tables in other files that old entries link to. */
export async function loadLegacyNames(file: Tables): Promise<LegacyNames> {
  const names: LegacyNames = new Map();
  const wanted = new Map<string, Set<string>>();
  for (const row of file.tables.flatMap((t) => t.rows)) {
    if (row.file && row.card) wanted.set(row.file, (wanted.get(row.file) ?? new Set()).add(`card:${row.card}`));
    if (row.tableFile && row.table)
      wanted.set(row.tableFile, (wanted.get(row.tableFile) ?? new Set()).add(`table:${row.table}`));
  }
  for (const [path, ids] of wanted) {
    const cards = [...ids].some((i) => i.startsWith('card:')) ? await loadCardIndexFile(path) : null;
    const tables = [...ids].some((i) => i.startsWith('table:')) ? await loadTablesFile(path) : null;
    for (const c of cards?.cards ?? []) names.set(key(path, c.id), c.name.trim());
    for (const t of tables?.tables ?? []) names.set(key(path, t.id), t.name.trim());
  }
  return names;
}

/**
 * The file with the old link fields of its entries written as links in their texts: a file as `[[File|label]]`, a
 * card as `[[Cards#Card|label]]`, a table as `[[#Table|label]]` (`[[File#Table|label]]` in another file). A link whose
 * target can't be named (the card or table is gone, or its name can't be written in a link) keeps what it can:
 * the file, or plain text. `path` is the file the entries are in; `files` the campaign's files.
 */
export function migrateTables(file: Tables, path: string, files: string[], names: LegacyNames): Tables {
  if (!hasLegacyLinks(file)) return file;
  const migrate = (row: TableRow): TableRow => {
    if (!isLegacyRow(row)) return row;
    const { file: target, card, table, tableFile, ...rest } = row;
    const label = plainLabel(row.text) || (target ? displayName(target) : '');
    let text: string;
    if (table && !tableFile) {
      const name = file.tables.find((t) => t.id === table)?.name.trim();
      text = name ? sameFileTableText(name, label) : label;
    } else if (table && tableFile) {
      const name = names.get(key(tableFile, table));
      text = fileLinkText(tableFile, name ?? '', label || name || '', files, path);
    } else if (target) {
      const name = card ? names.get(key(target, card)) : undefined;
      text = fileLinkText(target, name ?? '', label || name || '', files, path);
    } else text = row.text;
    return { ...rest, text };
  };
  return { ...file, tables: file.tables.map((t) => ({ ...t, rows: t.rows.map(migrate) })) };
}
