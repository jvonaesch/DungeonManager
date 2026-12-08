import { describe, expect, it } from 'vitest';
import { d20, dice, keptDice, roll } from './dice';

describe('roll', () => {
  it('adds the modifier to the sum of the dice', () => {
    const result = roll(dice(2, 6, 3), () => 0.5);
    expect(result.groups[0].rolls).toEqual([4, 4]);
    expect(result.total).toBe(11);
  });

  it('stays within 1..sides', () => {
    expect(roll(dice(1, 20), () => 0).groups[0].rolls).toEqual([1]);
    expect(roll(dice(1, 20), () => 0.9999).groups[0].rolls).toEqual([20]);
  });

  it('sums mixed dice', () => {
    const result = roll(
      {
        groups: [
          { count: 1, sides: 8 },
          { count: 2, sides: 6 },
        ],
        modifier: 1,
      },
      () => 0,
    );
    expect(result.groups.map((g) => g.rolls)).toEqual([[1], [1, 1]]);
    expect(result.total).toBe(4);
  });

  it('only counts the kept dice', () => {
    const values = [0.1, 0.9];
    const result = roll(d20(2, 'advantage'), () => values.shift()!);
    expect(result.groups[0].rolls).toEqual([3, 19]);
    expect(result.groups[0].kept).toEqual([false, true]);
    expect(result.total).toBe(21);
  });
});

describe('keptDice', () => {
  it('keeps the highest or lowest dice, dropping later ties', () => {
    expect(keptDice([3, 6, 1, 6], { mode: 'highest', count: 3 })).toEqual([true, true, false, true]);
    expect(keptDice([3, 6, 1, 6], { mode: 'lowest', count: 1 })).toEqual([false, false, true, false]);
    expect(keptDice([5, 5], { mode: 'highest', count: 1 })).toEqual([true, false]);
  });

  it('keeps everything without a rule', () => {
    expect(keptDice([1, 2], undefined)).toEqual([true, true]);
  });
});
