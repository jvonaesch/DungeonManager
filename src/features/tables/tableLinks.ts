import type { RollTable, TableLink } from '../../types/tables';
import type { LibraryTable } from '../library/tableLibrary';

/**
 * Table links, like feature, spell and item links: a table card of a card index can stand for a table of the global or
 * the campaign library. A card with `link.sync` shows the content of its source (name, die, rows); it keeps its own
 * copy underneath, so it still has content when the library entry is gone. Plain data code; `useTableLookup.ts`
 * supplies the data. See docs/ui/Library Links.md#Random tables
 */

type Linkable = Pick<RollTable, 'id' | 'name' | 'link'>;

/** Looks up what a link points at; undefined when it is missing. */
export interface TableLookup {
  global: (name: string) => LibraryTable | undefined;
  library: (name: string) => LibraryTable | undefined;
}

const key = (name: string) => name.trim().toLocaleLowerCase();

export function makeTableLookup(library: readonly LibraryTable[], global: readonly LibraryTable[] = []): TableLookup {
  return {
    global: (name) => global.find((t) => key(t.name) === key(name)),
    library: (name) => library.find((t) => key(t.name) === key(name)),
  };
}

/** The library table a link points at. */
export function tableLinkSource(link: TableLink, lookup: TableLookup): LibraryTable | undefined {
  if (link.library) return lookup.library(link.library);
  if (link.global) return lookup.global(link.global);
  return undefined;
}

/** A link to a table of the campaign library. */
export const libraryTableLink = (name: string, sync = true): TableLink => ({
  library: name,
  ...(sync ? { sync } : {}),
});
/** A link to a table of the global library. */
export const globalTableLink = (name: string, sync = true): TableLink => ({
  global: name,
  ...(sync ? { sync } : {}),
});

/** What a link points at, for messages. */
export const tableLinkWhere = (link: TableLink) => (link.global ? 'global library' : 'campaign library');

/** The fields of a card the content of a library table replaces. */
const contentOf = (id: string, entry: LibraryTable): Pick<RollTable, 'name' | 'dice' | 'outOfRange' | 'rows'> => ({
  name: entry.name,
  ...(entry.dice ? { dice: entry.dice } : {}),
  ...(entry.dice && entry.outOfRange ? { outOfRange: entry.outOfRange } : {}),
  // Rows have no ids in the library: they get stable ones from the card's, so a roll's highlight survives redraws.
  rows: entry.rows.map((r, i) => ({ id: `${id}-r${i + 1}`, text: r.text })),
});

/** `table` with the content of its source when it is synced and the source exists; else the table itself. */
export function resolveTable<T extends Linkable & Partial<RollTable>>(table: T, lookup: TableLookup): T {
  if (!table.link?.sync) return table;
  const found = tableLinkSource(table.link, lookup);
  if (!found) return table;
  const merged = { ...table, ...contentOf(table.id, found) } as T & Record<string, unknown>;
  if (!found.dice) delete merged.dice;
  if (!found.dice || !found.outOfRange) delete merged.outOfRange;
  return merged;
}

/** Whether the card is set to follow its source. */
export const isTableSynced = (table: Pick<RollTable, 'link'>) => !!table.link?.sync;

/** `table` linked to the library entry `entry` (its content is copied in and follows the entry while synced). */
export function linkedTable<T extends Linkable & Partial<RollTable>>(
  table: T,
  entry: LibraryTable,
  scope: 'global' | 'campaign',
): T {
  const link = scope === 'global' ? globalTableLink(entry.name) : libraryTableLink(entry.name);
  const next = { ...table, ...contentOf(table.id, entry), link } as T & Record<string, unknown>;
  if (!entry.dice) delete next.dice;
  if (!entry.dice || !entry.outOfRange) delete next.outOfRange;
  return next;
}

/** Changes whether a linked table follows its source: switching it off keeps what is shown as the card's own copy. */
export function setTableSync<T extends Linkable & Partial<RollTable>>(table: T, sync: boolean, lookup: TableLookup): T {
  if (!table.link) return table;
  if (sync) return resolveTable({ ...table, link: { ...table.link, sync: true } }, lookup);
  const baked = resolveTable(table, lookup);
  const link = { ...table.link };
  delete link.sync;
  return { ...baked, link };
}

/** `table` without its link, keeping the content it shows now. */
export function unlinkTable<T extends Linkable & Partial<RollTable>>(table: T, lookup: TableLookup): T {
  const baked = { ...resolveTable(table, lookup) };
  delete baked.link;
  return baked;
}
