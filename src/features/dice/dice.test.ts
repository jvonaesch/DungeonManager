import { describe, expect, it } from 'vitest';
import { roll } from './dice';

describe('roll', () => {
  it('adds the modifier to the sum of the dice', () => {
    const result = roll({ count: 2, sides: 6, modifier: 3 }, () => 0.5);
    expect(result.rolls).toEqual([4, 4]);
    expect(result.total).toBe(11);
  });

  it('stays within 1..sides', () => {
    expect(roll({ count: 1, sides: 20, modifier: 0 }, () => 0).rolls).toEqual([1]);
    expect(roll({ count: 1, sides: 20, modifier: 0 }, () => 0.9999).rolls).toEqual([20]);
  });
});
