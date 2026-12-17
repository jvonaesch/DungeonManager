import { Annotation, EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { hiddenFrontMatter } from './hiddenFrontMatter';

const make = (doc: string) => EditorState.create({ doc, extensions: hiddenFrontMatter(Annotation.define<boolean>()) });

describe('hidden front matter', () => {
  const doc = '---\ntags: [a]\n---\nBody';
  it('moves a cursor placed in the front matter below it', () => {
    for (const at of [0, 2, 5, 16]) {
      const state = make(doc).update({ selection: { anchor: at } }).state;
      expect(state.selection.main.head).toBe(18);
    }
  });
  it('keeps a cursor in the body', () => {
    expect(make(doc).update({ selection: { anchor: 20 } }).state.selection.main.head).toBe(20);
  });
  it('refuses edits that touch the front matter or its line break', () => {
    const backspace = make(doc).update({ changes: { from: 16, to: 17 } }).state;
    expect(backspace.doc.toString()).toBe(doc);
    expect(
      make(doc)
        .update({ changes: { from: 2, insert: 'x' } })
        .state.doc.toString(),
    ).toBe(doc);
    expect(
      make(doc)
        .update({ changes: { from: 18, insert: 'x' } })
        .state.doc.toString(),
    ).toBe('---\ntags: [a]\n---\nxBody');
  });
});
