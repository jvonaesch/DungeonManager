import { afterEach, describe, expect, it } from 'vitest';
import { EditorSelection, EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { insertTabChar } from './tabKey';

const views: EditorView[] = [];
afterEach(() => views.splice(0).forEach((v) => v.destroy()));

function view(doc: string, selection: EditorSelection) {
  const v = new EditorView({ state: EditorState.create({ doc, selection }) });
  views.push(v);
  return v;
}

describe('insertTabChar', () => {
  it('inserts a tab at the cursor', () => {
    const v = view('ab', EditorSelection.single(1));
    expect(insertTabChar(v)).toBe(true);
    expect(v.state.doc.toString()).toBe('a\tb');
    expect(v.state.selection.main.head).toBe(2);
  });

  it('replaces a selection', () => {
    const v = view('abc', EditorSelection.single(0, 2));
    insertTabChar(v);
    expect(v.state.doc.toString()).toBe('\tc');
  });
});
