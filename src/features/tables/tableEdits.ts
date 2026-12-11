import type { RollTable, TableRow, Tables } from '../../types/tables';

/**
 * Changes to a tables file (experimental): adding, moving and removing tables and rows, and which row a roll
 * lands on. Every function returns a new file and leaves the old one alone. See docs/ui/Tables View.md
 */

/** Drag data of a table card (JSON `{ file, table }`), for reordering and copying into other tables files. */
export const TABLE_DRAG_TYPE = 'application/x-dungeon-manager-table';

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

/** A copy of a table from another file, with fresh ids so they stay unique in this one. */
export function copyTable(file: Tables, table: RollTable): RollTable {
  const taken = allRowIds(file);
  return {
    ...table,
    id: newTable(file).id,
    rows: table.rows.map((r) => {
      const id = newId('row', taken);
      taken.push(id);
      return { ...r, id };
    }),
  };
}

export function updateTable(file: Tables, id: string, patch: Partial<RollTable>): Tables {
  return { ...file, tables: file.tables.map((t) => (t.id === id ? { ...t, ...patch } : t)) };
}

export function removeTable(file: Tables, id: string): Tables {
  return { ...file, tables: file.tables.filter((t) => t.id !== id) };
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

/** Appends one entry per dropped file (named after it) to a table, at `index` or at the bottom. */
export function addFileRows(
  file: Tables,
  tableId: string,
  paths: string[],
  name: (path: string) => string,
  index?: number,
): Tables {
  const taken = allRowIds(file);
  const rows = paths.map((path): TableRow => {
    const id = newId('row', taken);
    taken.push(id);
    return { id, text: name(path), file: path };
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

export function updateRow(file: Tables, tableId: string, rowId: string, text: string): Tables {
  return {
    ...file,
    tables: file.tables.map((t) =>
      t.id === tableId ? { ...t, rows: t.rows.map((r) => (r.id === rowId ? { ...r, text } : r)) } : t,
    ),
  };
}

/** Links an entry to a file; an empty entry gets the file's name as its text. */
export function linkRow(file: Tables, tableId: string, rowId: string, path: string, name: string): Tables {
  return {
    ...file,
    tables: file.tables.map((t) =>
      t.id === tableId
        ? {
            ...t,
            rows: t.rows.map((r) => (r.id === rowId ? { ...r, text: r.text.trim() ? r.text : name, file: path } : r)),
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

/**
 * Index of the row a roll lands on: a roll of 1 is the first row. Totals outside the table (e.g. after a modifier
 * was added in the dice popup) are clamped to the first or last row; null for an empty table.
 */
export function rowForRoll(table: RollTable, total: number): number | null {
  if (table.rows.length === 0) return null;
  return Math.max(0, Math.min(table.rows.length - 1, Math.round(total) - 1));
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
