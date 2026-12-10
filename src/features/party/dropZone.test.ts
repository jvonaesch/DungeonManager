import { describe, expect, it } from 'vitest';
import { dropZone, isAfter } from './dropZone';

const rect = { left: 100, top: 200, width: 300, height: 400 };

describe('dropZone', () => {
  it('swaps over the middle of the card', () => {
    expect(dropZone(rect, 250, 400)).toBe('swap');
  });

  it('inserts near the edges', () => {
    expect(dropZone(rect, 250, 210)).toBe('top');
    expect(dropZone(rect, 250, 590)).toBe('bottom');
    expect(dropZone(rect, 110, 400)).toBe('left');
    expect(dropZone(rect, 390, 400)).toBe('right');
    expect(isAfter('bottom')).toBe(true);
    expect(isAfter('right')).toBe(true);
    expect(isAfter('top')).toBe(false);
  });

  it('swaps when the card has no size (e.g. tests without layout)', () => {
    expect(dropZone({ left: 0, top: 0, width: 0, height: 0 }, 0, 0)).toBe('swap');
  });
});
