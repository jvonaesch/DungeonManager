import { describe, expect, it } from 'vitest';
import { hitPointsAfter, parseAmount, strikeAfterClick, strikeAfterEnter, type Strike } from './strike';

const open: Strike = { participant: 'a', kind: 'damage', amount: '' };

describe('damage and heal buttons', () => {
  it('parses positive whole amounts only', () => {
    expect(parseAmount(' 7 ')).toBe(7);
    expect(parseAmount('0')).toBeNull();
    expect(parseAmount('-3')).toBeNull();
    expect(parseAmount('2.5')).toBeNull();
    expect(parseAmount('')).toBeNull();
  });

  it('opens one field at a time, closes it on a second click and keeps the amount when switching', () => {
    expect(strikeAfterClick(null, 'a', 'damage')).toEqual(open);
    expect(strikeAfterClick(open, 'a', 'damage')).toBeNull();
    expect(strikeAfterClick({ ...open, amount: '4' }, 'a', 'heal')).toEqual({ ...open, kind: 'heal', amount: '4' });
    expect(strikeAfterClick({ ...open, amount: '4' }, 'b', 'damage')).toEqual({ ...open, participant: 'b' });
  });

  it('Enter applies a valid amount to the participant and closes', () => {
    expect(strikeAfterEnter({ ...open, amount: 'x' })).toEqual({ strike: { ...open, amount: 'x' } });
    expect(strikeAfterEnter({ ...open, amount: '6' })).toEqual({
      strike: null,
      hit: { participant: 'a', kind: 'damage', amount: 6 },
    });
  });

  it('applies damage through temporary hit points and caps healing', () => {
    const hp = { current: 5, max: 10, temp: 3 };
    expect(hitPointsAfter(hp, { participant: 'x', kind: 'damage', amount: 4 })).toEqual({
      current: 4,
      max: 10,
      temp: 0,
    });
    expect(hitPointsAfter(hp, { participant: 'x', kind: 'heal', amount: 20 })).toEqual({
      current: 10,
      max: 10,
      temp: 3,
    });
  });
});
