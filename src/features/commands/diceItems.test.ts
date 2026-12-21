import { describe, expect, it } from 'vitest';
import { diceItems, looksLikeRoll, notationItem } from './diceItems';

describe('dice in the palette', () => {
  it('recognises rolls', () => {
    expect(looksLikeRoll('2d6+3')).toBe(true);
    expect(looksLikeRoll('d20')).toBe(true);
    expect(looksLikeRoll('goblin')).toBe(false);
    expect(looksLikeRoll('12')).toBe(false);
  });

  it('offers the typed roll first, then matching common rolls', () => {
    const items = diceItems('d20');
    expect(items[0]!.title).toBe('Roll 1d20');
    expect(items.length).toBeGreaterThan(1);
  });

  it('lists the common rolls for an empty text and nothing readable for nonsense', () => {
    expect(diceItems('').length).toBeGreaterThan(0);
    expect(notationItem('banana')).toBeNull();
  });
});
