import { ensureSyntaxTree } from '@codemirror/language';
import { Facet, StateEffect, StateField, type EditorState, type Range } from '@codemirror/state';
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
 * Tables are drawn as real tables while the cursor is not in them. A block widget replaces the table's lines, which
 * a view plugin may not do, so this is a state field. See docs/ui/Text View.md#Live editing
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
      // The cursor in a table shows its markdown lines, but only while the editor has the focus: a text that
      // opens with its cursor at 0 (or the focus in a table cell) draws a table at the top as a table.
      if (state.field(hasFocus, false) && state.selection.ranges.some((r) => r.from <= to && r.to >= from))
        return false;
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

/** The table drawing with the focus tracking it depends on. */
export const tableExtensions = [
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
