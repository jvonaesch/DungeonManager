import { describe, expect, it } from 'vitest';
import { hitPointsAfter, parseAmount } from './strike';

describe('damage and heal buttons', () => {
  it('parses positive whole amounts only', () => {
    expect(parseAmount(' 7 ')).toBe(7);
    expect(parseAmount('0')).toBeNull();
    expect(parseAmount('-3')).toBeNull();
    expect(parseAmount('2.5')).toBeNull();
    expect(parseAmount('')).toBeNull();
  });

  it('applies damage through temporary hit points and caps healing', () => {
    const hp = { current: 5, max: 10, temp: 3 };
    expect(hitPointsAfter(hp, 'damage', 4)).toEqual({ current: 4, max: 10, temp: 0 });
    expect(hitPointsAfter(hp, 'heal', 20)).toEqual({ current: 10, max: 10, temp: 3 });
  });
});
