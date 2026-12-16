import type { Extension } from '@codemirror/state';
import { EditorState, Prec } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

/**
 * Symbol pairing of the markdown editors (on top of CodeMirror's `closeBrackets()`): `(` `[` `{` `*` `_` write their
 * counterpart and put the cursor between them; with text selected they wrap it instead; typing a closing `)` `]` `}`
 * where the same one already stands steps over it instead of doubling it; `*` or `_` typed inside a fresh pair
 * (`*|*`) makes the double pair for bold (`**|**`). A `*` at the start of a line (a bullet) is not paired.
 * See docs/ui/Text View.md#Live editing
 */
const CLOSERS = new Set([')', ']', '}']);
const SYMMETRIC = new Set(['*', '_']);

/** Pure decision for one typed character; null leaves it to `closeBrackets()`. Exported for tests. */
export function pairingChange(
  doc: string,
  from: number,
  to: number,
  typed: string,
): { from: number; to: number; insert: string; cursor: number } | null {
  if (typed.length !== 1) return null;
  const before = doc[from - 1];
  const after = doc[to];
  if (from === to && CLOSERS.has(typed) && after === typed) return { from, to, insert: '', cursor: from + 1 };
  if (from === to && SYMMETRIC.has(typed)) {
    // `*|*` + `*` -> `**|**`
    if (before === typed && after === typed) return { from, to, insert: typed + typed, cursor: from + 1 };
    // A bullet or a quote marker is no emphasis.
    if (typed === '*') {
      const lineStart = doc.lastIndexOf('\n', from - 1) + 1;
      if (/^[\s>]*$/.test(doc.slice(lineStart, from))) return { from, to, insert: typed, cursor: from + 1 };
    }
  }
  return null;
}

export const markdownPairing: Extension = [
  EditorState.languageData.of(() => [{ closeBrackets: { brackets: ['(', '[', '{', '*', '_'] } }]),
  Prec.high(
    EditorView.inputHandler.of((view, from, to, text) => {
      const sel = view.state.selection.main;
      if (!sel.empty || from !== sel.from || to !== sel.to) return false;
      const change = pairingChange(view.state.doc.toString(), from, to, text);
      if (!change) return false;
      view.dispatch({
        changes:
          change.insert || change.to > change.from
            ? { from: change.from, to: change.to, insert: change.insert }
            : undefined,
        selection: { anchor: change.cursor },
        userEvent: 'input.type',
      });
      return true;
    }),
  ),
];
