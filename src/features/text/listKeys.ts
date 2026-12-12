import { EditorSelection, type EditorState, type Transaction } from '@codemirror/state';
import type { Command } from '@codemirror/view';

/**
 * Enter in a list continues it, like in Obsidian: a new line with the next bullet, number or (unchecked) task box.
 * Enter on an empty item ends the list instead. Elsewhere (and when the cursor is not at the end of the line) it is
 * the normal Enter.
 */
const ITEM = /^(\s*(?:>\s*)*)([-*+]|\d{1,9}[.)])(\s+)(\[[ xX]\]\s+)?/;

export function continueList(state: EditorState): Transaction | null {
  const range = state.selection.main;
  if (!range.empty) return null;
  const line = state.doc.lineAt(range.head);
  const m = ITEM.exec(line.text);
  if (!m || range.head !== line.to || range.head < line.from + m[0].length) return null;
  if (line.text.length === m[0].length) {
    // An empty item: remove its marker.
    return state.update({
      changes: { from: line.from, to: line.to, insert: m[1].replace(/\s*>\s*$/, '') ? m[1] : '' },
      selection: EditorSelection.cursor(line.from + (m[1].replace(/\s*>\s*$/, '') ? m[1].length : 0)),
      userEvent: 'input',
    });
  }
  const number = /^\d/.test(m[2]) ? `${parseInt(m[2], 10) + 1}${m[2].slice(-1)}` : m[2];
  const insert = `\n${m[1]}${number}${m[3]}${m[4] ? '[ ] ' : ''}`;
  return state.update({
    changes: { from: range.head, insert },
    selection: EditorSelection.cursor(range.head + insert.length),
    scrollIntoView: true,
    userEvent: 'input',
  });
}

export const continueListCommand: Command = (view) => {
  const tr = continueList(view.state);
  if (!tr) return false;
  view.dispatch(tr);
  return true;
};
