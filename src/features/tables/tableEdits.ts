import type { RollTable, TableRow, Tables } from '../../types/tables';
import { sameHeading } from '../text/markdown';
import { plainLabel, qualifyLink, rowLinkOf, wikiText } from './rowLink';

/**
 * Changes to a random tables file: adding, moving and removing tables and rows, and which row a roll
 * lands on. Every function returns a new file and leaves the old one alone. See docs/ui/Random Tables View.md
 */

/** Drag data of a table card (JSON `{ file, table }`), for reordering and copying into other tables files. */
export const TABLE_DRAG_TYPE = 'application/x-dungeon-manager-table';

/** Drag data of a table row (JSON `{ file, table, row }`), for reordering and moving it into other tables. */
export const ROW_DRAG_TYPE = 'application/x-dungeon-manager-table-row';

/** A short random id, unique enough within one file; `taken` ids are skipped. */
export function newId(prefix: string, taken: Iterable<string> = []): string {
  const used = new Set(taken);
  for (;;) {
    const id = `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
    if (!used.has(id)) return id;
  }
}

const allRowIds = (file: Tables) => file.tables.flatMap((t) => t.rows.map((r) => r.id));

export function newTable(file: Tables, name = ''): RollTable {
  return {
    id: newId(
      'table',
      file.tables.map((t) => t.id),
    ),
    name,
    rows: [],
  };
}

export function addTable(file: Tables, table: RollTable = newTable(file)): Tables {
  return { ...file, tables: [...file.tables, table] };
}

/** `row` without the fields old files linked with (they are links in the text now, see `migrateTables`). */
function withoutLegacyLinks(row: TableRow): TableRow {
  const rest = { ...row };
  delete rest.file;
  delete rest.card;
  delete rest.table;
  delete rest.tableFile;
  return rest;
}

/**
 * A copy of a table with fresh ids so they stay unique in `file`. Moved from one tables file into another (`from`),
 * its entries that link to tables of the file it left (`[[#Table]]`) now link into it (`from.ref` is the name that
 * finds that file; without it they become plain text).
 */
export function copyTable(
  file: Tables,
  table: RollTable,
  from?: { path: string; into: string; ref?: string },
): RollTable {
  const taken = allRowIds(file);
  return {
    ...table,
    id: newTable(file).id,
    rows: table.rows.map((r) => {
      const id = newId('row', taken);
      taken.push(id);
      const text = from ? qualifyLink(r.text, from.ref ?? null) : r.text;
      return { ...withoutLegacyLinks(r), text, id };
    }),
  };
}

export function updateTable(file: Tables, id: string, patch: Partial<RollTable>): Tables {
  return { ...file, tables: file.tables.map((t) => (t.id === id ? { ...t, ...patch } : t)) };
}

/** The entries of `file` that link to the table `name` of the file itself (`[[#name]]`), changed by `change`. */
function mapTableLinks(file: Tables, name: string, change: (text: string, label: string) => string): Tables {
  if (!name.trim()) return file;
  let changed = false;
  const tables = file.tables.map((t) => {
    if (!t.rows.some((r) => isLinkTo(r.text, name))) return t;
    changed = true;
    return {
      ...t,
      rows: t.rows.map((r) => {
        const link = isLinkTo(r.text, name) ? rowLinkOf(r.text) : null;
        return link ? { ...r, text: change(r.text, link.label) } : r;
      }),
    };
  });
  return changed ? { ...file, tables } : file;
}

const isLinkTo = (text: string, name: string) => {
  const link = rowLinkOf(text);
  return !!link && !link.target && sameHeading(link.heading, name);
};

/** Removes a table; entries that stood for it (`[[#Table]]`) stay as plain entries with their label. */
export function removeTable(file: Tables, id: string): Tables {
  const gone = file.tables.find((t) => t.id === id);
  const rest = { ...file, tables: file.tables.filter((t) => t.id !== id) };
  return gone ? mapTableLinks(rest, gone.name, (_text, label) => plainLabel(label)) : rest;
}

/** Where a table went when it was moved into another tables file. */
export interface TableMove {
  from: { file: string; id: string };
  to: { file: string; id: string };
}

/**
 * The file a table was moved out of, without that table; its entries that linked to it (`[[#Table]]`) now link to where
 * it went (`ref` is the name that finds the file it went into; without it they become plain entries).
 */
export function removeMovedTable(file: Tables, move: TableMove, ref?: string): Tables {
  const gone = file.tables.find((t) => t.id === move.from.id);
  const rest = { ...file, tables: file.tables.filter((t) => t.id !== move.from.id) };
  if (!gone) return rest;
  return mapTableLinks(rest, gone.name, (_text, label) =>
    ref ? wikiText(ref, gone.name.trim(), label) : plainLabel(label),
  );
}

/** Moves a table to `index` (in the list without it), clamped to the list. */
export function moveTable(file: Tables, id: string, index: number): Tables {
  const table = file.tables.find((t) => t.id === id);
  if (!table) return file;
  const rest = file.tables.filter((t) => t.id !== id);
  const at = Math.max(0, Math.min(rest.length, index));
  return { ...file, tables: [...rest.slice(0, at), table, ...rest.slice(at)] };
}

/** Moves a dragged table before or after another table of the same file. */
export function dropTable(file: Tables, id: string, onto: string, after: boolean): Tables {
  if (id === onto) return file;
  const rest = file.tables.filter((t) => t.id !== id);
  const target = rest.findIndex((t) => t.id === onto);
  if (target < 0) return file;
  return moveTable(file, id, target + (after ? 1 : 0));
}

/** Inserts an empty row at `index` (0 = before the first row, `rows.length` = at the bottom). Returns its id too. */
export function addRow(file: Tables, tableId: string, index: number): { file: Tables; rowId: string } {
  const rowId = newId('row', allRowIds(file));
  const row: TableRow = { id: rowId, text: '' };
  const next = {
    ...file,
    tables: file.tables.map((t) => {
      if (t.id !== tableId) return t;
      const at = Math.max(0, Math.min(t.rows.length, index));
      return { ...t, rows: [...t.rows.slice(0, at), row, ...t.rows.slice(at)] };
    }),
  };
  return { file: next, rowId };
}

/** Adds entries with these texts to a table, at `index` or at the bottom. */
export function addRowTexts(file: Tables, tableId: string, texts: string[], index?: number): Tables {
  const taken = allRowIds(file);
  const rows = texts.map((text): TableRow => {
    const id = newId('row', taken);
    taken.push(id);
    return { id, text };
  });
  return {
    ...file,
    tables: file.tables.map((t) => {
      if (t.id !== tableId) return t;
      const at = Math.max(0, Math.min(t.rows.length, index ?? t.rows.length));
      return { ...t, rows: [...t.rows.slice(0, at), ...rows, ...t.rows.slice(at)] };
    }),
  };
}

/** A card of a card index (or a spell of a spell list) dragged in: its file, id and name. */
export interface CardRef {
  file: string;
  id: string;
  name: string;
  /** Whether the file can focus the card (card indexes can, spell lists only open). */
  focus: boolean;
}

/** Reads the drag data of a card (`CARD_DRAG_TYPE`: `{ file, card }`) or of a spell (`SPELL_DRAG_TYPE`: `{ file, spell }`). */
export function readCardRef(text: string, key: 'card' | 'spell'): CardRef | null {
  try {
    const parsed = JSON.parse(text) as Record<string, { id?: unknown; name?: unknown } | string | undefined>;
    const item = parsed[key];
    if (typeof parsed.file !== 'string' || !item || typeof item !== 'object') return null;
    if (typeof item.id !== 'string' || typeof item.name !== 'string') return null;
    return { file: parsed.file, id: item.id, name: item.name, focus: key === 'card' };
  } catch {
    return null;
  }
}

export function updateRow(file: Tables, tableId: string, rowId: string, text: string): Tables {
  return {
    ...file,
    tables: file.tables.map((t) =>
      t.id === tableId ? { ...t, rows: t.rows.map((r) => (r.id === rowId ? { ...r, text } : r)) } : t,
    ),
  };
}

/** Turns a link entry into plain text: its label (or `name` when it has none). Plain entries stay as they are. */
export function unlinkRow(file: Tables, tableId: string, rowId: string, name: string): Tables {
  return {
    ...file,
    tables: file.tables.map((t) =>
      t.id === tableId
        ? {
            ...t,
            rows: t.rows.map((r) => {
              const link = r.id === rowId ? rowLinkOf(r.text) : null;
              return link ? { ...r, text: plainLabel(link.label) || name } : r;
            }),
          }
        : t,
    ),
  };
}

export function removeRow(file: Tables, tableId: string, rowId: string): Tables {
  return {
    ...file,
    tables: file.tables.map((t) => (t.id === tableId ? { ...t, rows: t.rows.filter((r) => r.id !== rowId) } : t)),
  };
}

/** Moves a row up (-1) or down (+1) within its table. */
export function moveRow(file: Tables, tableId: string, rowId: string, by: -1 | 1): Tables {
  return {
    ...file,
    tables: file.tables.map((t) => {
      if (t.id !== tableId) return t;
      const from = t.rows.findIndex((r) => r.id === rowId);
      const to = from + by;
      if (from < 0 || to < 0 || to >= t.rows.length) return t;
      const rows = [...t.rows];
      [rows[from], rows[to]] = [rows[to], rows[from]];
      return { ...t, rows };
    }),
  };
}

/** Reads the drag data of a table card, or null when it is not one. */
export function readTableDrag(text: string): { file: string; table: RollTable } | null {
  try {
    const data = JSON.parse(text) as { file?: unknown; table?: RollTable };
    if (typeof data.file !== 'string' || !data.table || !Array.isArray(data.table.rows)) return null;
    return { file: data.file, table: data.table };
  } catch {
    return null;
  }
}

/** Swaps two tables (a card dropped onto the middle of another card). */
export function swapTables(file: Tables, a: string, b: string): Tables {
  const i = file.tables.findIndex((t) => t.id === a);
  const j = file.tables.findIndex((t) => t.id === b);
  if (i < 0 || j < 0 || i === j) return file;
  const tables = [...file.tables];
  [tables[i], tables[j]] = [tables[j], tables[i]];
  return { ...file, tables };
}

/**
 * Moves a row to `index` of a table of the same file (also from another table). `index` counts the target's rows as
 * they are shown, the dragged row included, so it is the gap the row was dropped into.
 */
export function placeRow(file: Tables, rowId: string, tableId: string, index: number): Tables {
  const from = file.tables.find((t) => t.rows.some((r) => r.id === rowId));
  const target = file.tables.find((t) => t.id === tableId);
  if (!from || !target) return file;
  const row = from.rows.find((r) => r.id === rowId)!;
  const current = target.rows.findIndex((r) => r.id === rowId);
  let at = Math.max(0, Math.min(target.rows.length, index));
  // Taking the row out first moves the gaps below it up by one.
  if (current >= 0 && current < at) at -= 1;
  if (current === at) return file;
  return {
    ...file,
    tables: file.tables.map((t) => {
      const rows = t.rows.filter((r) => r.id !== rowId);
      if (t.id === tableId) return { ...t, rows: [...rows.slice(0, at), row, ...rows.slice(at)] };
      return t.id === from.id ? { ...t, rows } : t;
    }),
  };
}

/** Swaps two rows of a file, also across tables (a row dropped onto the middle of another one). */
export function swapRows(file: Tables, a: string, b: string): Tables {
  if (a === b) return file;
  const find = (id: string) => {
    for (const t of file.tables) {
      const at = t.rows.findIndex((r) => r.id === id);
      if (at >= 0) return { table: t.id, at, row: t.rows[at] };
    }
    return null;
  };
  const from = find(a);
  const to = find(b);
  if (!from || !to) return file;
  return {
    ...file,
    tables: file.tables.map((t) => ({
      ...t,
      rows: t.rows.map((r) => (r.id === a ? to.row : r.id === b ? from.row : r)),
    })),
  };
}

/**
 * Inserts rows at `index` of a table, with fresh ids where theirs are already taken here. Rows from another file
 * (`from`: the name that finds it, or null when unknown) keep their links, except to tables of that file itself.
 */
export function insertRows(
  file: Tables,
  tableId: string,
  rows: TableRow[],
  index: number,
  from?: string | null,
): Tables {
  const taken = allRowIds(file);
  const added = rows.map((r) => {
    const id = taken.includes(r.id) ? newId('row', taken) : r.id;
    taken.push(id);
    return { ...withoutLegacyLinks(r), text: from === undefined ? r.text : qualifyLink(r.text, from), id };
  });
  return {
    ...file,
    tables: file.tables.map((t) => {
      if (t.id !== tableId) return t;
      const at = Math.max(0, Math.min(t.rows.length, index));
      return { ...t, rows: [...t.rows.slice(0, at), ...added, ...t.rows.slice(at)] };
    }),
  };
}

/** Reads the drag data of a table row, or null when it is not one. */
export function readRowDrag(text: string): { file: string; table: string; row: TableRow } | null {
  try {
    const data = JSON.parse(text) as { file?: unknown; table?: unknown; row?: TableRow };
    if (typeof data.file !== 'string' || typeof data.table !== 'string') return null;
    if (!data.row || typeof data.row.id !== 'string' || typeof data.row.text !== 'string') return null;
    return { file: data.file, table: data.table, row: data.row };
  } catch {
    return null;
  }
}

/** The gap a dragged row would drop into: before the first row whose middle is below the pointer, else the end. */
export function rowDropIndex(rows: { top: number; height: number }[], y: number): number {
  const i = rows.findIndex((r) => y < r.top + r.height / 2);
  return i < 0 ? rows.length : i;
}

/** Where a row dragged over a list of rows lands: in a gap (top / bottom third of a row, or beyond the rows) or swapped with the row under the pointer (middle third). */
export type RowPlace = { gap: number } | { swap: number };

export function rowDropPlace(rows: { top: number; height: number }[], y: number): RowPlace {
  for (let i = 0; i < rows.length; i++) {
    const { top, height } = rows[i];
    if (y >= top + height) continue;
    const f = height > 0 ? (y - top) / height : 0.5;
    return f < 1 / 3 ? { gap: i } : f > 2 / 3 ? { gap: i + 1 } : { swap: i };
  }
  return { gap: rows.length };
}

/**
 * Rows dropped into another tables file: the file they came from removes them when the drag ends, so they are
 * moved, not copied. Keyed by `file` and row id.
 */
const movedOut = new Set<string>();
export function markRowMovedOut(file: string, rowId: string) {
  movedOut.add(`${file}\n${rowId}`);
}
/** Whether a row of `file` was moved into another file by the drag that just ended (asks only once). */
export function takeRowMovedOut(file: string, rowId: string): boolean {
  return movedOut.delete(`${file}\n${rowId}`);
}

/**
 * Tables dropped into another tables file: the file they came from removes them when the drag ends, so they are
 * moved, not copied. Keyed by `file` and table id.
 */
const tablesMovedOut = new Map<string, TableMove>();
export function markTableMovedOut(move: TableMove) {
  tablesMovedOut.set(`${move.from.file}\n${move.from.id}`, move);
}
/** Where a table of `file` was moved to by the drag that just ended (asks only once), or null. */
export function takeTableMovedOut(file: string, tableId: string): TableMove | null {
  const key = `${file}\n${tableId}`;
  const move = tablesMovedOut.get(key) ?? null;
  tablesMovedOut.delete(key);
  return move;
}
