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

/** Splits one table line into its raw cells; `\|` does not split. */
export function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  const cells: string[] = [];
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\' && i + 1 < s.length) {
      cur += ch + s[++i];
    } else if (ch === '|') {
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
  const end = endIdx < 0 ? doc.length : endIdx;
  const text = serializeTable(table);
  const blank = doc.slice(start, end).trim() === '';
  const from = blank ? start : end;
  const prevLine = start > 0 ? doc.slice(doc.lastIndexOf('\n', start - 2) + 1, start - 1) : '';
  const before = blank ? (prevLine.trim() === '' ? '' : '\n') : '\n\n';
  const insert = before + text + '\n';
  const tableFrom = from + before.length;
  return { from, to: from, insert, tableFrom, cursor: from + insert.length };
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

export type CellSegKind = 'plain' | 'syntax' | 'bold' | 'italic' | 'code' | 'link' | 'mark' | 'strike';

const TOKENS: { re: RegExp; kind: CellSegKind; open: number; close: (m: RegExpExecArray) => number }[] = [
  { re: /^`[^`]+`/, kind: 'code', open: 1, close: () => 1 },
  { re: /^\[\[[^\]]+\]\]/, kind: 'link', open: 2, close: () => 2 },
  { re: /^\[[^\]]*\]\([^)]*\)/, kind: 'link', open: 1, close: (m) => m[0].length - m[0].indexOf('](') },
  { re: /^(\*\*|__)(?=\S)[^]+?\1/, kind: 'bold', open: 2, close: () => 2 },
  { re: /^==(?=\S)[^]+?==/, kind: 'mark', open: 2, close: () => 2 },
  { re: /^~~(?=\S)[^]+?~~/, kind: 'strike', open: 2, close: () => 2 },
  { re: /^(\*|_)(?=\S)[^*_]+?\1/, kind: 'italic', open: 1, close: () => 1 },
];

/**
 * Splits the markdown of one cell into styled pieces for the editing field's overlay: the text between the
 * markers is `bold`, `link`, …, and the markers themselves are `syntax`. The pieces joined give the text again.
 */
export function highlightCell(text: string): { text: string; kind: CellSegKind }[] {
  const out: { text: string; kind: CellSegKind }[] = [];
  const push = (t: string, kind: CellSegKind) => {
    if (!t) return;
    const last = out[out.length - 1];
    if (last && last.kind === kind) last.text += t;
    else out.push({ text: t, kind });
  };
  let i = 0;
  while (i < text.length) {
    if (text[i] === '\\' && i + 1 < text.length) {
      push(text.slice(i, i + 2), 'plain');
      i += 2;
      continue;
    }
    const rest = text.slice(i);
    let hit = false;
    for (const t of TOKENS) {
      const m = t.re.exec(rest);
      if (!m) continue;
      const close = t.close(m);
      push(m[0].slice(0, t.open), 'syntax');
      push(m[0].slice(t.open, m[0].length - close), t.kind);
      push(m[0].slice(m[0].length - close), 'syntax');
      i += m[0].length;
      hit = true;
      break;
    }
    if (!hit) {
      push(text[i], 'plain');
      i++;
    }
  }
  return out;
}
