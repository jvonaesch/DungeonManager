import { describe, expect, it } from 'vitest';
import { abilityModifier, formatModifier } from './abilities';

describe('abilityModifier', () => {
  it.each([
    [1, -5],
    [9, -1],
    [10, 0],
    [11, 0],
    [17, 3],
    [20, 5],
  ])('score %i gives %i', (score, modifier) => {
    expect(abilityModifier(score)).toBe(modifier);
  });
});

describe('formatModifier', () => {
  it('prefixes non-negative values with +', () => {
    expect(formatModifier(0)).toBe('+0');
    expect(formatModifier(3)).toBe('+3');
    expect(formatModifier(-2)).toBe('-2');
  });
});
