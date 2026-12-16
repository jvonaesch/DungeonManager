/**
 * Editing of markdown (pipe) tables as data: parse the table's lines into raw cell texts, change rows, columns and
 * alignment, write the lines back. The live editor's table widget and the *Insert table* menu entry use it.
 * Cells keep their markdown as typed (`**bold**`, `[[links]]`); only `|` is escaped. See docs/ui/Text View.md#Tables
 */

export type Align = 'left' | 'center' | 'right' | null;

export interface TableData {
  head: string[];
  align: Align[];
  /** Body rows, each as wide as `head`. */
  rows: string[][];
}

/** Splits one table line into its raw cells; `\|` does not split, and neither does a `|` inside a `[[link|text]]`. */
export function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  const cells: string[] = [];
  let cur = '';
  let inLink = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\' && i + 1 < s.length) {
      cur += ch + s[++i];
    } else if (s.startsWith('[[', i) && !inLink) {
      inLink = true;
      cur += '[[';
      i++;
    } else if (s.startsWith(']]', i) && inLink) {
      inLink = false;
      cur += ']]';
      i++;
    } else if (ch === '|' && !inLink) {
      cells.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim() !== '' || cells.length === 0 || !line.trim().endsWith('|')) cells.push(cur.trim());
  return cells;
}

/** Makes typed text safe for one cell: one line, `|` escaped. */
export function escapeCell(text: string): string {
  let out = '';
  const s = text.replace(/\s*[\r\n]+\s*/g, ' ').trim();
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\' && i + 1 < s.length) out += ch + s[++i];
    else if (ch === '|') out += '\\|';
    else out += ch;
  }
  return out;
}

function alignOf(cell: string): Align {
  const left = cell.startsWith(':');
  const right = cell.endsWith(':');
  return left && right ? 'center' : left ? 'left' : right ? 'right' : null;
}

/** Parses the lines of a table (header, delimiter row, body rows); null when they are not a table. */
export function parseTableSource(source: string): TableData | null {
  const lines = source.split('\n').filter((l) => l.trim() !== '');
  if (lines.length < 2) return null;
  const head = splitRow(lines[0]);
  const delim = splitRow(lines[1]);
  if (!delim.every((c) => /^:?-+:?$/.test(c))) return null;
  const width = head.length;
  const fit = <T>(cells: T[], fill: T) => Array.from({ length: width }, (_, i) => (i < cells.length ? cells[i] : fill));
  return {
    head,
    align: fit(delim.map(alignOf), null),
    rows: lines.slice(2).map((l) => fit(splitRow(l), '')),
  };
}

const delimiter = (a: Align) => (a === 'center' ? ':---:' : a === 'left' ? ':---' : a === 'right' ? '---:' : '---');
const line = (cells: string[]) => `| ${cells.join(' | ')} |`;

export function serializeTable(t: TableData): string {
  return [line(t.head), line(t.align.map(delimiter)), ...t.rows.map(line)].join('\n');
}

/** A new table: header texts "Column 1…" and empty body rows. */
export function newTable(columns = 3, rows = 2): TableData {
  return {
    head: Array.from({ length: columns }, (_, i) => `Column ${i + 1}`),
    align: Array.from({ length: columns }, () => null),
    rows: Array.from({ length: rows }, () => Array.from({ length: columns }, () => '')),
  };
}

/** Row indexes: `-1` is the header, `0…` the body rows. */
export function setCell(t: TableData, row: number, col: number, text: string): TableData {
  if (row < 0) return { ...t, head: t.head.map((c, i) => (i === col ? text : c)) };
  return { ...t, rows: t.rows.map((r, y) => (y === row ? r.map((c, i) => (i === col ? text : c)) : r)) };
}

/** A rectangle of cells (inclusive, row `-1` is the header); `r0 <= r1` and `c0 <= c1`. */
export interface CellRect {
  r0: number;
  c0: number;
  r1: number;
  c1: number;
}

/** The rectangle between two cells, whichever is the corner. */
export function rectBetween(a: { row: number; col: number }, b: { row: number; col: number }): CellRect {
  return {
    r0: Math.min(a.row, b.row),
    r1: Math.max(a.row, b.row),
    c0: Math.min(a.col, b.col),
    c1: Math.max(a.col, b.col),
  };
}

/** Empties every cell of the rectangle (the table keeps its rows and columns). */
export function clearCells(t: TableData, rect: CellRect): TableData {
  const inside = (row: number, col: number) => row >= rect.r0 && row <= rect.r1 && col >= rect.c0 && col <= rect.c1;
  return {
    ...t,
    head: t.head.map((c, i) => (inside(-1, i) ? '' : c)),
    rows: t.rows.map((r, y) => r.map((c, i) => (inside(y, i) ? '' : c))),
  };
}

/** What Delete does with a selection: the whole table, whole rows, whole columns, or only empties the cells. */
export type DeleteKind = 'table' | 'rows' | 'columns' | 'cells';

export function deleteKind(t: TableData, rect: CellRect): DeleteKind {
  const allCols = rect.c0 <= 0 && rect.c1 >= t.head.length - 1;
  const allRows = rect.r0 <= -1 && rect.r1 >= t.rows.length - 1;
  if (allCols && allRows) return 'table';
  // The header row cannot be removed: a selection of only the header just empties it.
  if (allCols && rect.r1 >= 0) return 'rows';
  if (allRows) return 'columns';
  return 'cells';
}

/**
 * Delete on a selection: a whole table is removed (null), whole rows or columns are removed with their cells (a
 * header that is part of a rows selection is only emptied), anything else is emptied.
 */
export function deleteCells(t: TableData, rect: CellRect): TableData | null {
  const kind = deleteKind(t, rect);
  if (kind === 'table') return null;
  if (kind === 'rows') {
    const cleared = rect.r0 < 0 ? clearCells(t, { ...rect, r0: -1, r1: -1 }) : t;
    return { ...cleared, rows: cleared.rows.filter((_, y) => y < rect.r0 || y > rect.r1) };
  }
  if (kind === 'columns') {
    let next = t;
    for (let c = Math.min(rect.c1, t.head.length - 1); c >= Math.max(rect.c0, 0); c--) next = removeColumn(next, c);
    return next;
  }
  return clearCells(t, rect);
}

/** The raw texts of the rectangle, row by row. */
export function cellsOf(t: TableData, rect: CellRect): string[][] {
  const out: string[][] = [];
  for (let row = rect.r0; row <= rect.r1; row++) {
    const cells = row < 0 ? t.head : t.rows[row];
    out.push((cells ?? []).slice(rect.c0, rect.c1 + 1));
  }
  return out;
}

/** The selected cells as a markdown table of their own: the first row becomes its header, columns keep their alignment. */
export function subTable(t: TableData, rect: CellRect): string {
  const grid = cellsOf(t, rect);
  const align = t.align.slice(rect.c0, rect.c1 + 1);
  const [head, ...rows] = grid;
  return serializeTable({ head, align, rows });
}

/** The selected cells as tab separated text (what spreadsheets paste). */
export function cellsAsTabs(t: TableData, rect: CellRect): string {
  return cellsOf(t, rect)
    .map((r) => r.join('\t'))
    .join('\n');
}

/** Reads pasted text as a grid of cells: a markdown table (its delimiter row is dropped) or tab separated lines. */
export function parseGrid(text: string): string[][] | null {
  const lines = text.replace(/\r/g, '').split('\n');
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
  if (!lines.length) return null;
  const piped = lines.every((l) => l.trim().startsWith('|'));
  if (piped) {
    const rows = lines.map(splitRow);
    return rows.filter((r) => !r.every((c) => /^:?-+:?$/.test(c)));
  }
  if (lines.some((l) => l.includes('\t'))) return lines.map((l) => l.split('\t').map(escapeCell));
  return null;
}

/**
 * Writes a grid into the table with its top left cell at (`row`, `col`): body rows are added when the grid is taller,
 * columns that do not exist are left out.
 */
export function pasteGrid(t: TableData, row: number, col: number, grid: string[][]): TableData {
  let next = t;
  grid.forEach((cells, dy) => {
    const y = row + dy;
    while (y >= next.rows.length) next = insertRow(next, next.rows.length);
    cells.forEach((text, dx) => {
      if (col + dx < next.head.length) next = setCell(next, y, col + dx, text);
    });
  });
  return next;
}

/** Inserts an empty body row so that it becomes row `at` (0 = first body row, `rows.length` = last). */
export function insertRow(t: TableData, at: number): TableData {
  const rows = [...t.rows];
  rows.splice(
    Math.max(0, Math.min(at, rows.length)),
    0,
    t.head.map(() => ''),
  );
  return { ...t, rows };
}

export function removeRow(t: TableData, row: number): TableData {
  return row < 0 ? t : { ...t, rows: t.rows.filter((_, y) => y !== row) };
}

/** Inserts an empty column so that it becomes column `at`. */
export function insertColumn(t: TableData, at: number): TableData {
  const i = Math.max(0, Math.min(at, t.head.length));
  const add = <T>(cells: T[], v: T) => [...cells.slice(0, i), v, ...cells.slice(i)];
  return {
    head: add(t.head, `Column ${t.head.length + 1}`),
    align: add<Align>(t.align, null),
    rows: t.rows.map((r) => add(r, '')),
  };
}

/** Removes a column; the last remaining column stays. */
export function removeColumn(t: TableData, col: number): TableData {
  if (t.head.length <= 1) return t;
  const drop = <T>(cells: T[]) => cells.filter((_, i) => i !== col);
  return { head: drop(t.head), align: drop(t.align), rows: t.rows.map(drop) };
}

export function setAlign(t: TableData, col: number, align: Align): TableData {
  return { ...t, align: t.align.map((a, i) => (i === col ? align : a)) };
}

/**
 * The change that inserts a new table at `pos`: on the line when it is empty, otherwise on a new paragraph below
 * the line (a table must start at the beginning of a line and follow a blank line). `cursor` lands on the line
 * after the table so the table is drawn at once; `tableFrom` is where the table starts.
 */
export function insertTableChange(
  doc: string,
  pos: number,
  table: TableData = newTable(),
): { from: number; to: number; insert: string; tableFrom: number; cursor: number } {
  const start = doc.lastIndexOf('\n', pos - 1) + 1;
  const endIdx = doc.indexOf('\n', pos);
  const lineEnd = endIdx < 0 ? doc.length : endIdx;
  const blank = doc.slice(start, lineEnd).trim() === '';
  let end = lineEnd;
  // On a line of another table the new one goes below that whole table, never into the middle of it (which would
  // merge the two into one broken table).
  if (!blank && doc.slice(start, lineEnd).trimStart().startsWith('|')) {
    for (;;) {
      const next = doc.indexOf('\n', end + 1);
      const line = doc.slice(end + 1, next < 0 ? doc.length : next);
      if (end >= doc.length || !line.trimStart().startsWith('|')) break;
      end = next < 0 ? doc.length : next;
    }
  }
  const text = serializeTable(table);
  const from = blank ? start : end;
  const prevLine = start > 0 ? doc.slice(doc.lastIndexOf('\n', start - 2) + 1, start - 1) : '';
  const before = blank ? (prevLine.trim() === '' ? '' : '\n') : '\n\n';
  // Below a line the original line break ends the table; an empty line must follow it unless one does already.
  const rest = doc.slice(from);
  const blankFollows = !blank && /^\n[ \t]*(\n|$)/.test(rest);
  const insert = before + text + (blankFollows ? '' : '\n');
  const tableFrom = from + before.length;
  return { from, to: from, insert, tableFrom, cursor: from + insert.length + (blankFollows ? 1 : 0) };
}

/**
 * Where in a cell's markdown a click on its drawn text belongs: `shown` is the text as drawn, `k` how many of its
 * characters lie before the click. The drawn text is the markdown without its syntax, so its characters are found
 * in order in the markdown (`**Aria**`, 2 → after "Ar"). Falls back to the end.
 */
export function rawOffset(raw: string, shown: string, k: number): number {
  let at = 0;
  for (let m = 0; m < k && m < shown.length; m++) {
    const found = raw.indexOf(shown[m], at);
    if (found < 0) return raw.length;
    at = found + 1;
  }
  return at;
}
