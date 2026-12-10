import { describe, expect, it } from 'vitest';
import { rowDropPlace } from './rowDrop';

describe('rowDropPlace', () => {
  const rect = { top: 100, height: 90 };
  it('goes before near the top, after near the bottom and swaps in the middle', () => {
    expect(rowDropPlace(rect, 110)).toBe('before');
    expect(rowDropPlace(rect, 145)).toBe('swap');
    expect(rowDropPlace(rect, 185)).toBe('after');
    expect(rowDropPlace({ top: 0, height: 0 }, 5)).toBe('swap');
  });
});
