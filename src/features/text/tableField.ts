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
 * The markdown of a table is never shown: a cursor that would land inside a drawn table is moved past it, to its
 * end when it came from above and to its start when it came from below (so Up and Down step over a table).
 */
const keepOutOfTables = EditorState.transactionFilter.of((tr) => {
  if (!tr.selection || tr.docChanged) return tr;
  const tables = tableRanges(tr.startState);
  if (tables.length === 0) return tr;
  const before = tr.startState.selection.main.head;
  let moved = false;
  const ranges = tr.selection.ranges.map((r) => {
    const t = tables.find((x) => r.empty && r.head > x.from && r.head < x.to);
    if (!t) return r;
    moved = true;
    return EditorSelection.cursor(before <= t.from ? t.to : t.from);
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

/** The table drawing with the focus tracking it depends on. */
export const tableExtensions = [
  keepOutOfTables,
  separateTables,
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
