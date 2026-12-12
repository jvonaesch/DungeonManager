import { describe, expect, it } from 'vitest';
import { minimalChange } from './minimalChange';

describe('minimalChange', () => {
  it('touches only the part that differs', () => {
    expect(minimalChange('one two three', 'one three')).toEqual({ from: 5, to: 9, insert: '' });
    expect(minimalChange('abc', 'abXc')).toEqual({ from: 2, to: 2, insert: 'X' });
    expect(minimalChange('same', 'same')).toEqual({ from: 4, to: 4, insert: '' });
    expect(minimalChange('', 'new')).toEqual({ from: 0, to: 0, insert: 'new' });
  });
});
