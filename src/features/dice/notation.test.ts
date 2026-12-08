import { describe, expect, it } from 'vitest';
import { formatModifier, formatNotation } from './notation';

describe('formatNotation', () => {
  it('leaves out a zero modifier', () => {
    expect(formatNotation({ count: 1, sides: 20, modifier: 0 })).toBe('1d20');
  });

  it('shows the sign of the modifier', () => {
    expect(formatNotation({ count: 2, sides: 6, modifier: 3 })).toBe('2d6 + 3');
    expect(formatNotation({ count: 1, sides: 8, modifier: -1 })).toBe('1d8 − 1');
  });
});

describe('formatModifier', () => {
  it('always shows a sign', () => {
    expect(formatModifier(2)).toBe('+2');
    expect(formatModifier(0)).toBe('+0');
    expect(formatModifier(-4)).toBe('−4');
  });
});
