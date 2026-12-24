import { describe, expect, it } from 'vitest';
import { d20, dice, hasNatural1, hasNatural20, isStandardDie, keptDice, roll } from './dice';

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

  it('keeps the dice furthest from the average for extreme, the higher one on a tie', () => {
    // d20: the average is 10.5, so 2 (8.5 away) beats 12 (1.5 away) and 18 (7.5 away) beats 9.
    expect(keptDice([12, 2], { mode: 'extreme', count: 1 }, 20)).toEqual([false, true]);
    expect(keptDice([9, 18], { mode: 'extreme', count: 1 }, 20)).toEqual([false, true]);
    expect(keptDice([1, 20, 10, 11], { mode: 'extreme', count: 2 }, 20)).toEqual([true, true, false, false]);
    // As far from the average on both sides (1 and 20 on a d20): the better, higher roll is kept, in either order.
    expect(keptDice([1, 20], { mode: 'extreme', count: 1 }, 20)).toEqual([false, true]);
    expect(keptDice([20, 1], { mode: 'extreme', count: 1 }, 20)).toEqual([true, false]);
    expect(keptDice([4, 4], { mode: 'extreme', count: 1 }, 20)).toEqual([true, false]);
  });

  it('keeps everything without a rule', () => {
    expect(keptDice([1, 2], undefined)).toEqual([true, true]);
  });
});

describe('any die size', () => {
  it('rolls dice that are not standard', () => {
    expect(roll(dice(1, 7), () => 0.999).groups[0].rolls).toEqual([7]);
    expect(isStandardDie(7)).toBe(false);
    expect(isStandardDie(20)).toBe(true);
  });
});

describe('natural 1', () => {
  it('needs a kept d20 showing 1', () => {
    expect(hasNatural1(roll(dice(1, 20), () => 0))).toBe(true);
    expect(hasNatural1(roll(dice(1, 20), () => 0.5))).toBe(false);
    expect(hasNatural1(roll(dice(1, 6), () => 0))).toBe(false);
    expect(hasNatural1(roll(dice(6, 20), () => 0))).toBe(true);
    // Only a roll of d20s alone: not mixed with other dice or groups.
    expect(
      hasNatural1(
        roll(
          {
            groups: [
              { count: 1, sides: 20 },
              { count: 1, sides: 6 },
            ],
            modifier: 0,
          },
          () => 0,
        ),
      ),
    ).toBe(false);
    expect(
      hasNatural1(
        roll(
          {
            groups: [
              { count: 1, sides: 20 },
              { count: 1, sides: 20 },
            ],
            modifier: 0,
          },
          () => 0,
        ),
      ),
    ).toBe(false);
    // Advantage with a 1 and a 20: the 1 is dropped.
    const values = [0, 0.999];
    expect(hasNatural1(roll(d20(0, 'advantage'), () => values.shift()!))).toBe(false);
  });
});

describe('natural 20', () => {
  it('needs a kept d20 showing 20', () => {
    expect(hasNatural20(roll(dice(1, 20), () => 0.999))).toBe(true);
    expect(hasNatural20(roll(dice(1, 20, 5), () => 0.5))).toBe(false);
    // A 20 on another die size does not count.
    expect(hasNatural20(roll(dice(1, 100), () => 0.195))).toBe(false);
    expect(hasNatural20(roll(dice(6, 20), () => 0.999))).toBe(true);
    // A constant (the modifier) does not count as another die.
    expect(hasNatural20(roll(dice(1, 20, 5), () => 0.999))).toBe(true);
    expect(
      hasNatural20(
        roll(
          {
            groups: [
              { count: 1, sides: 20 },
              { count: 1, sides: 6 },
            ],
            modifier: 0,
          },
          () => 0.999,
        ),
      ),
    ).toBe(false);
    // Disadvantage with a 20 and a 1: the 20 is dropped.
    const values = [0.999, 0];
    expect(hasNatural20(roll(d20(0, 'disadvantage'), () => values.shift()!))).toBe(false);
  });
});
