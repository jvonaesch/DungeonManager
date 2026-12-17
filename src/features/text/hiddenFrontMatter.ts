import { EditorSelection, EditorState, type AnnotationType } from '@codemirror/state';
import { frontMatterEnd } from './livePreview';

/**
 * Hidden front matter (see `hideFrontMatter`) is out of reach: the cursor and selection cannot enter it (they are
 * moved to the first line below it) and edits made in the editor cannot touch it or the line break after it. Changes
 * from outside (the picture and tag controls, undo of the tab) still can.
 */
export function hiddenFrontMatter(external: AnnotationType<boolean>) {
  return [
    EditorState.changeFilter.of((tr) => {
      if (tr.annotation(external)) return true;
      const end = frontMatterEnd(tr.startState.doc);
      // The returned ranges are the ones where changes are suppressed.
      return end && end < tr.startState.doc.length ? [0, end + 1] : true;
    }),
    EditorState.transactionFilter.of((tr) => {
      const end = frontMatterEnd(tr.newDoc);
      if (!end || end >= tr.newDoc.length || !tr.selection || tr.selection.ranges.every((r) => r.from > end)) return tr;
      const ranges = tr.selection.ranges.map((r) =>
        EditorSelection.range(Math.max(r.anchor, end + 1), Math.max(r.head, end + 1)),
      );
      return [tr, { selection: EditorSelection.create(ranges, tr.selection.mainIndex), sequential: true }];
    }),
  ];
}
