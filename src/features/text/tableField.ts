import { ensureSyntaxTree } from '@codemirror/language';
import { Facet, StateField, type EditorState, type Range } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';
import { TableWidget, type WidgetContext } from './editorWidgets';
import { frontMatterEnd, refreshLive } from './livePreview';
import { parseMarkdown } from './markdown';

/** Where the editor gets the campaign's files from (for the links inside tables). Set by `LiveEditor`. */
export const widgetContext = Facet.define<() => WidgetContext, () => WidgetContext>({
  combine: (values) => values[0] ?? (() => ({ files: [], path: '' })),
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
      if (state.selection.ranges.some((r) => r.from <= to && r.to >= from)) return false;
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
    tr.docChanged || tr.selection || tr.effects.some((e) => e.is(refreshLive)) ? build(tr.state) : value,
  provide: (field) => [
    EditorView.decorations.from(field),
    EditorView.atomicRanges.of((view) => view.state.field(field)),
  ],
});
