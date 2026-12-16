import { describe, expect, it } from 'vitest';
import { EditorState } from '@codemirror/state';
import { closeBrackets, insertBracket } from '@codemirror/autocomplete';
import { markdownPairing, pairingChange } from './pairing';

describe('pairingChange', () => {
  it('steps over a closing symbol that is already there', () => {
    expect(pairingChange('(a)', 2, 2, ')')).toEqual({ from: 2, to: 2, insert: '', cursor: 3 });
    expect(pairingChange('[[a]]', 3, 3, ']')).toEqual({ from: 3, to: 3, insert: '', cursor: 4 });
    expect(pairingChange('(a', 2, 2, ')')).toBeNull();
  });

  it('makes bold from a fresh pair of asterisks', () => {
    expect(pairingChange('a **', 3, 3, '*')).toEqual({ from: 3, to: 3, insert: '**', cursor: 4 });
    expect(pairingChange('a __', 3, 3, '_')).toEqual({ from: 3, to: 3, insert: '__', cursor: 4 });
    // Only inside a pair of the same symbol.
    expect(pairingChange('a *_', 3, 3, '*')).toBeNull();
  });

  it('does not pair a bullet', () => {
    expect(pairingChange('', 0, 0, '*')).toEqual({ from: 0, to: 0, insert: '*', cursor: 1 });
    expect(pairingChange('a\n  ', 4, 4, '*')).toEqual({ from: 4, to: 4, insert: '*', cursor: 5 });
    expect(pairingChange('word ', 5, 5, '*')).toBeNull();
  });

  it('ignores multi-character input', () => {
    expect(pairingChange('', 0, 0, '**')).toBeNull();
  });
});

describe('markdownPairing with closeBrackets', () => {
  const state = (doc: string, anchor: number, head = anchor) =>
    EditorState.create({ doc, selection: { anchor, head }, extensions: [closeBrackets(), markdownPairing] });

  it('wraps a selection', () => {
    const s = state('a word b', 2, 6);
    const tr = insertBracket(s, '*');
    expect(tr?.newDoc.toString()).toBe('a *word* b');
    expect(insertBracket(s, '(')?.newDoc.toString()).toBe('a (word) b');
  });

  it('writes the counterpart on its own', () => {
    expect(insertBracket(state('a ', 2), '_')?.newDoc.toString()).toBe('a __');
    expect(insertBracket(state('a ', 2), '{')?.newDoc.toString()).toBe('a {}');
  });
});
