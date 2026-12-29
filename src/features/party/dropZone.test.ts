import { describe, expect, it } from 'vitest';
import { dropZone, isAfter, isNoopDrop } from './dropZone';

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

describe('isNoopDrop', () => {
  it('is true for a card on itself and for the places next to it that keep the order', () => {
    expect(isNoopDrop(2, 2, 'swap')).toBe(true);
    expect(isNoopDrop(2, 2, 'top')).toBe(true);
    expect(isNoopDrop(2, 3, 'top')).toBe(true);
    expect(isNoopDrop(2, 1, 'bottom')).toBe(true);
    expect(isNoopDrop(2, 1, 'right')).toBe(true);
    expect(isNoopDrop(2, 2, 'bottom')).toBe(true);
  });
  it('is false for real moves and swaps', () => {
    expect(isNoopDrop(2, 3, 'swap')).toBe(false);
    expect(isNoopDrop(2, 0, 'top')).toBe(false);
    expect(isNoopDrop(-1, 0, 'top')).toBe(false);
  });
});
