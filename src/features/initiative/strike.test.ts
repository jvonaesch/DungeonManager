import { describe, expect, it } from 'vitest';
import {
  hitPointsAfter,
  parseAmount,
  strikeAfterClick,
  strikeAfterDrop,
  strikeAfterEnter,
  type Strike,
} from './strike';

const open: Strike = { source: 'a', kind: 'damage', target: null, amount: '' };

describe('damage and heal tools', () => {
  it('parses positive whole amounts only', () => {
    expect(parseAmount(' 7 ')).toBe(7);
    expect(parseAmount('0')).toBeNull();
    expect(parseAmount('-3')).toBeNull();
    expect(parseAmount('2.5')).toBeNull();
    expect(parseAmount('')).toBeNull();
  });

  it('opens one field at a time and closes it on a second click', () => {
    expect(strikeAfterClick(null, 'a', 'damage')).toEqual(open);
    expect(strikeAfterClick(open, 'a', 'damage')).toBeNull();
    expect(strikeAfterClick(open, 'a', 'heal')).toEqual({ ...open, kind: 'heal' });
    expect(strikeAfterClick(open, 'b', 'damage')).toEqual({ ...open, source: 'b' });
  });

  it('drag first: opens the field aimed at the target, Enter applies', () => {
    const { strike, hit } = strikeAfterDrop(null, 'a', 'heal', 'b');
    expect(hit).toBeUndefined();
    expect(strike).toEqual({ source: 'a', kind: 'heal', target: 'b', amount: '' });
    expect(strikeAfterEnter({ ...strike!, amount: 'x' })).toEqual({ strike: { ...strike!, amount: 'x' } });
    expect(strikeAfterEnter({ ...strike!, amount: '4' })).toEqual({
      strike: null,
      hit: { target: 'b', kind: 'heal', amount: 4 },
    });
  });

  it('amount first: dropping the same tool applies and closes', () => {
    expect(strikeAfterDrop({ ...open, amount: '6' }, 'a', 'damage', 'c')).toEqual({
      strike: null,
      hit: { target: 'c', kind: 'damage', amount: 6 },
    });
    // Without a valid amount, or with the other tool, the drop aims a fresh field instead.
    expect(strikeAfterDrop(open, 'a', 'damage', 'c').hit).toBeUndefined();
    expect(strikeAfterDrop({ ...open, amount: '6' }, 'a', 'heal', 'c')).toEqual({
      strike: { source: 'a', kind: 'heal', target: 'c', amount: '' },
    });
    // Enter without a target does nothing.
    expect(strikeAfterEnter({ ...open, amount: '6' }).hit).toBeUndefined();
  });

  it('applies damage through temporary hit points and caps healing', () => {
    const hp = { current: 5, max: 10, temp: 3 };
    expect(hitPointsAfter(hp, { target: 'x', kind: 'damage', amount: 4 })).toEqual({ current: 4, max: 10, temp: 0 });
    expect(hitPointsAfter(hp, { target: 'x', kind: 'heal', amount: 20 })).toEqual({ current: 10, max: 10, temp: 3 });
  });
});
