import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { continueList } from './listKeys';

/** Presses Enter with the cursor at `|` (or at the end); returns the text with the cursor marked, or null. */
function enter(text: string): string | null {
  const cursor = text.includes('|') ? text.indexOf('|') : text.length;
  const doc = text.replace('|', '');
  const tr = continueList(EditorState.create({ doc, selection: { anchor: cursor } }));
  if (!tr) return null;
  const out = tr.state.doc.toString();
  const at = tr.state.selection.main.head;
  return out.slice(0, at) + '|' + out.slice(at);
}

describe('continueList', () => {
  it('continues bullets, numbers and tasks', () => {
    expect(enter('- one')).toBe('- one\n- |');
    expect(enter('  * nested')).toBe('  * nested\n  * |');
    expect(enter('9. nine')).toBe('9. nine\n10. |');
    expect(enter('- [x] done')).toBe('- [x] done\n- [ ] |');
  });

  it('ends the list on an empty item', () => {
    expect(enter('- one\n- ')).toBe('- one\n|');
    expect(enter('1. ')).toBe('|');
  });

  it('leaves other lines and cursors in the middle of an item to the normal Enter', () => {
    expect(enter('plain text')).toBeNull();
    expect(enter('- one| two')).toBeNull();
    expect(enter('# - heading')).toBeNull();
  });
});
