import { codeFolding, foldable, foldedRanges, foldEffect, foldService, unfoldEffect } from '@codemirror/language';
import type { EditorState } from '@codemirror/state';
import { EditorView, WidgetType } from '@codemirror/view';

/**
 * Foldable callouts: `> [!note]- Title` starts folded, `> [!note]+ Title` starts open, and both fold by a click on the
 * chevron at the end of the title line. The folded text stays in the file. See docs/ui/Text View.md#Live editing
 */
const FOLDABLE = /^(?:\s*>)+\s*\[![A-Za-z0-9_-]+\]([+-])/;

/** End of the quote that starts at line `n` (the last of the following lines that start with `>`). */
function quoteEnd(state: EditorState, n: number): number {
  let last = n;
  while (last < state.doc.lines && /^\s*>/.test(state.doc.line(last + 1).text)) last++;
  return last;
}

/** `[!type]+`/`-` on this line, and the line that is not itself inside another quote line. */
export function foldMarker(state: EditorState, lineNo: number): '+' | '-' | null {
  const m = FOLDABLE.exec(state.doc.line(lineNo).text);
  if (!m) return null;
  if (lineNo > 1 && /^\s*>/.test(state.doc.line(lineNo - 1).text)) return null;
  return quoteEnd(state, lineNo) > lineNo ? (m[1] as '+' | '-') : null;
}

const calloutFolds = foldService.of((state, lineStart) => {
  const line = state.doc.lineAt(lineStart);
  if (!foldMarker(state, line.number)) return null;
  return { from: line.to, to: state.doc.line(quoteEnd(state, line.number)).to };
});

/** Whether the callout whose title line ends at `lineEnd` is folded now. */
export function isFolded(state: EditorState, lineEnd: number): boolean {
  let folded = false;
  foldedRanges(state).between(lineEnd, lineEnd, (from) => {
    if (from === lineEnd) folded = true;
  });
  return folded;
}

/** The folds a text starts with: its `[!type]-` callouts. */
export function initialFolds(state: EditorState) {
  const effects = [];
  for (let n = 1; n <= state.doc.lines; n++)
    if (foldMarker(state, n) === '-') {
      const line = state.doc.line(n);
      effects.push(foldEffect.of({ from: line.to, to: state.doc.line(quoteEnd(state, n)).to }));
    }
  return effects;
}

/** The chevron at the end of a foldable callout's title line. */
export class FoldToggle extends WidgetType {
  constructor(
    readonly folded: boolean,
    readonly lineEnd: number,
  ) {
    super();
  }
  eq(other: FoldToggle) {
    return other.folded === this.folded && other.lineEnd === this.lineEnd;
  }
  toDOM(view: EditorView) {
    const button = document.createElement('span');
    button.className = `cm-md-fold-toggle${this.folded ? ' cm-md-fold-toggle--folded' : ''}`;
    button.setAttribute('role', 'button');
    button.setAttribute('aria-label', this.folded ? 'Unfold callout' : 'Fold callout');
    button.setAttribute('aria-expanded', String(!this.folded));
    button.textContent = '›';
    // Acts on pointer down so the editor does not move its cursor (and show the symbols) first.
    button.addEventListener('mousedown', (e) => {
      e.preventDefault();
      toggleFold(view, this.lineEnd);
    });
    return button;
  }
  ignoreEvent() {
    return true;
  }
}

export function toggleFold(view: EditorView, lineEnd: number) {
  const line = view.state.doc.lineAt(lineEnd);
  const range = foldable(view.state, line.from, line.to);
  if (!range) return;
  view.dispatch({ effects: (isFolded(view.state, lineEnd) ? unfoldEffect : foldEffect).of(range) });
}

export const calloutFolding = [
  calloutFolds,
  codeFolding({
    placeholderDOM: (_view, onclick) => {
      const el = document.createElement('span');
      el.className = 'cm-md-fold-placeholder';
      el.textContent = '…';
      el.setAttribute('aria-label', 'Folded text');
      el.addEventListener('click', onclick);
      return el;
    },
  }),
];

export { foldEffect, unfoldEffect };
