import { ensureSyntaxTree } from '@codemirror/language';
import { EditorSelection, EditorState, Facet, StateEffect, StateField, type Range, type Text } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';
import { TableWidget } from './editorWidgets';
import type { LinkActions } from './linkActions';
import { frontMatterEnd, refreshLive } from './livePreview';
import { parseMarkdown } from './markdown';

/** Where the editor gets the campaign's files from (for the links inside tables). Set by `LiveEditor`. */
export const widgetContext = Facet.define<() => LinkActions, () => LinkActions>({
  combine: (values) =>
    values[0] ?? (() => ({ files: [], path: '', writable: false, open: () => undefined, create: () => undefined })),
});

/** Whether the editor has the focus (a table is only opened for editing where the cursor is, once the editor is in use). */
export const setFocus = StateEffect.define<boolean>();
const hasFocus = StateField.define<boolean>({
  create: () => false,
  update: (value, tr) => tr.effects.reduce((v, e) => (e.is(setFocus) ? e.value : v), value),
});

/**
 * Tables are always drawn as real tables, the cursor is kept out of them (`keepOutOfTables`). A block widget replaces
 * the table's lines, which a view plugin may not do, so this is a state field. See docs/ui/Text View.md#Live editing
 */
function build(state: EditorState): DecorationSet {
  const tree = ensureSyntaxTree(state, state.doc.length, 50);
  if (!tree) return Decoration.none;
  const fmEnd = frontMatterEnd(state.doc);
  const ctx = state.facet(widgetContext)();
  const out: Range<Decoration>[] = [];
  tree.iterate({
    enter: (node) => {
      if (node.name !== 'Table') return;
      const { from, to } = node;
      if (from < fmEnd || state.doc.lineAt(from).from !== from || state.doc.lineAt(to).to !== to) return false;
      const source = state.doc.sliceString(from, to);
      const table = parseMarkdown(source)[0];
      if (table?.type !== 'table') return false;
      out.push(
        Decoration.replace({
          widget: new TableWidget(source, from, ctx, table.head, table.align, table.rows),
          block: true,
        }).range(from, to),
      );
      return false;
    },
  });
  return Decoration.set(out, true);
}

export const tableField = StateField.define<DecorationSet>({
  create: build,
  update: (value, tr) =>
    tr.docChanged || tr.selection || tr.effects.some((e) => e.is(refreshLive) || e.is(setFocus))
      ? build(tr.state)
      : value,
  provide: (field) => [
    EditorView.decorations.from(field),
    EditorView.atomicRanges.of((view) => view.state.field(field)),
  ],
});

/** The ranges of the drawn tables of a state. */
function tableRanges(state: EditorState): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  state.field(tableField, false)?.between(0, state.doc.length, (from, to) => {
    out.push({ from, to });
  });
  return out;
}

/**
 * Where a cursor goes that would stand in a drawn table or on its first or last character: **never on the table**.
 * Moving forward or clicking at its end, it goes to the empty line below the table (or stays at the very end of the
 * document); moving backward or clicking at its start, to the end of the line above it. `before` is where the cursor
 * came from and `pointer` tells a click from a key.
 */
export function settleOutsideTable(
  doc: Text,
  table: { from: number; to: number },
  head: number,
  before: number,
  pointer: boolean,
): number | null {
  if (head < table.from || head > table.to) return null;
  const below = table.to < doc.length ? table.to + 1 : table.to;
  const above = table.from > 0 ? table.from - 1 : table.from;
  if (head === table.from) return pointer || before >= table.from ? above : below;
  if (head === table.to) return pointer || before <= table.to ? below : above;
  return before <= table.from ? below : above;
}

const keepOutOfTables = EditorState.transactionFilter.of((tr) => {
  if (!tr.selection || tr.docChanged) return tr;
  const tables = tableRanges(tr.startState);
  if (tables.length === 0) return tr;
  const before = tr.startState.selection.main.head;
  const pointer = tr.isUserEvent('select.pointer');
  let moved = false;
  const ranges = tr.selection.ranges.map((r) => {
    if (!r.empty) return r;
    for (const t of tables) {
      const to = settleOutsideTable(tr.startState.doc, t, r.head, before, pointer);
      if (to !== null && to !== r.head) {
        moved = true;
        return EditorSelection.cursor(to);
      }
    }
    return r;
  });
  return moved ? [tr, { selection: EditorSelection.create(ranges, tr.selection.mainIndex), sequential: true }] : tr;
});

const isTableLine = (line: string) => line.trimStart().startsWith('|');

/**
 * Pasting a table right below (or above) another one must not glue them into one broken table: an empty line is
 * added between them. `separateTables` is the text to insert, given the document and where it goes.
 */
export function separatedPaste(doc: Text, from: number, to: number, insert: string): string {
  if (!isTableLine(insert.trim().split('\n')[0] ?? '')) return insert;
  const at = doc.lineAt(from);
  let out = insert;
  const prev = at.number > 1 ? doc.line(at.number - 1) : null;
  // Directly below a table line (or in its last line, which the paste moves below).
  if (from === at.to && isTableLine(at.text)) out = '\n\n' + out;
  else if (from === at.from && at.text.trim() === '' && prev && isTableLine(prev.text)) out = '\n' + out;
  const after = doc.lineAt(to);
  if (to === after.from && isTableLine(after.text) && !out.endsWith('\n\n')) out += out.endsWith('\n') ? '\n' : '\n\n';
  return out;
}

const separateTables = EditorState.transactionFilter.of((tr) => {
  if (!tr.docChanged || !tr.isUserEvent('input.paste')) return tr;
  let single: { from: number; to: number; insert: string } | null = null;
  let count = 0;
  tr.changes.iterChanges((from, to, _a, _b, inserted) => {
    count++;
    single = { from, to, insert: inserted.toString() };
  });
  if (count !== 1 || !single) return tr;
  const { from, to, insert } = single as { from: number; to: number; insert: string };
  const next = separatedPaste(tr.startState.doc, from, to, insert);
  if (next === insert) return tr;
  return {
    changes: { from, to, insert: next },
    selection: EditorSelection.cursor(from + next.length),
    userEvent: 'input.paste',
    scrollIntoView: true,
  };
});

/**
 * The edit for typing or pasting plain text with the cursor at the edge of a drawn table (the cursor can stand at its
 * start or end, which are on the table's first and last row): the text goes above or below the table in a paragraph of
 * its own, never into a row (which would break the table and make the text seem to land above it). Null when the
 * position is not at a table.
 */
export function outsideTableInsert(
  doc: Text,
  tables: { from: number; to: number }[],
  pos: number,
  insert: string,
): { from: number; insert: string } | null {
  if (insert === '' || isTableLine(insert.trimStart())) return null;
  const text = insert.replace(/^\n+|\n+$/g, '');
  // On the empty line directly above a table: the text fills it and an empty line is kept between text and table.
  const above = tables.find((t) => pos === t.from - 1 && t.from > 0 && doc.lineAt(pos).text === '');
  if (above) return { from: pos, insert: `${text}\n` };
  // On the line directly below a table: an empty line stays between the table and the text.
  const under = tables.find((t) => pos === t.to + 1 && pos <= doc.length);
  if (under) return { from: pos, insert: doc.lineAt(pos).text === '' ? `\n${text}` : `\n${text}\n\n` };
  const table = tables.find((t) => pos === t.from || pos === t.to);
  if (!table) return null;
  if (pos === table.from) return { from: table.from, insert: `${text}\n\n` };
  const rest = doc.sliceString(table.to);
  if (rest === '') return { from: table.to, insert: `\n\n${text}` };
  // Below the table: after the empty line that follows it (which stays between them), or a new paragraph in front of the text that follows.
  if (rest.startsWith('\n\n') || rest === '\n') return { from: table.to + 1, insert: `\n${text}` };
  return { from: table.to + 1, insert: `\n${text}\n\n` };
}

const keepInputOutOfTables = EditorState.transactionFilter.of((tr) => {
  if (!tr.docChanged || !(tr.isUserEvent('input.paste') || tr.isUserEvent('input.type'))) return tr;
  let single: { from: number; to: number; insert: string } | null = null;
  let count = 0;
  tr.changes.iterChanges((from, to, _a, _b, inserted) => {
    count++;
    single = { from, to, insert: inserted.toString() };
  });
  if (count !== 1 || !single) return tr;
  const { from, to, insert } = single as { from: number; to: number; insert: string };
  if (from !== to) return tr;
  const moved = outsideTableInsert(tr.startState.doc, tableRanges(tr.startState), from, insert);
  if (!moved) return tr;
  return {
    changes: { from: moved.from, insert: moved.insert },
    selection: EditorSelection.cursor(moved.from + moved.insert.replace(/\n+$/, '').length),
    userEvent: tr.isUserEvent('input.paste') ? 'input.paste' : 'input.type',
    scrollIntoView: true,
  };
});

/**
 * Deleting must not pull the text below a table up against its last row: GFM then reads that line as one more row of
 * the table, and the line seems to vanish. A deletion that would do so only moves the cursor to the end of the table.
 */
/** How many table lines are directly followed by a text line (no empty line between). */
function gluedLines(doc: Text): number {
  let n = 0;
  for (let i = 1; i < doc.lines; i++) {
    const next = doc.line(i + 1).text;
    if (isTableLine(doc.line(i).text) && next.trim() !== '' && !isTableLine(next)) n++;
  }
  return n;
}

const keepTableSeparated = EditorState.transactionFilter.of((tr) => {
  if (!tr.docChanged || !tr.isUserEvent('delete')) return tr;
  const tables = tableRanges(tr.startState);
  // Backspace or Delete next to a drawn table never deletes the table (it is one unit to the cursor); an explicit
  // selection or the *Delete table* menu entry does.
  let hitsTable = false;
  if (tr.isUserEvent('delete.backward') || tr.isUserEvent('delete.forward'))
    tr.changes.iterChangedRanges((from, to) => {
      if (tables.some((t) => from < t.to && to > t.from)) hitsTable = true;
    });
  if (!hitsTable && gluedLines(tr.newDoc) <= gluedLines(tr.startState.doc)) return tr;
  // Not deleted: the cursor steps over the table to the line above it, like the left arrow.
  const head = tr.startState.selection.main.head;
  const near = tables.find((t) => head >= t.from - 1 && head <= t.to + 1) ?? tables.filter((t) => t.to <= head).at(-1);
  if (!near) return [];
  return { selection: EditorSelection.cursor(near.from > 0 ? near.from - 1 : 0), scrollIntoView: true };
});

/** The table drawing with the focus tracking it depends on. */
export const tableExtensions = [
  keepOutOfTables,
  separateTables,
  keepInputOutOfTables,
  keepTableSeparated,
  hasFocus,
  // `focus` and `blur` do not bubble, so a text field inside a table cell does not count as the editor's focus.
  EditorView.domEventHandlers({
    focus: (_e, view) => {
      view.dispatch({ effects: setFocus.of(true) });
      return false;
    },
    blur: (_e, view) => {
      view.dispatch({ effects: setFocus.of(false) });
      return false;
    },
  }),
  tableField,
];
