import { describe, expect, it } from 'vitest';
import { newStatSheet, type StatSheet } from '../../types/statSheet';
import { hitDiceLeft, hitDicePool, regainHitDice, spendHitDice, withHitDiceRows } from './hitDice';
import { restSheet } from './rest';

const fighter: StatSheet = {
  ...newStatSheet('Brom'),
  abilities: { str: 10, dex: 10, con: 14, int: 10, wis: 10, cha: 10 },
  hitDice: '3d10 + 2d8',
  hitPoints: { current: 10, max: 40, temp: 0 },
};

describe('hit dice pool', () => {
  it('reads the notation by die size, largest first', () => {
    expect(hitDicePool(fighter)).toEqual([
      { sides: 10, total: 3, left: 3 },
      { sides: 8, total: 2, left: 2 },
    ]);
    expect(hitDiceLeft(hitDicePool({ ...fighter, hitDiceUsed: { '10': 1, '8': 5 } }))).toBe(2);
  });

  it('is empty without dice notation', () => {
    expect(hitDicePool({ hitDice: undefined })).toEqual([]);
    expect(hitDicePool({ hitDice: 'lots' })).toEqual([]);
  });
});

describe('spending hit dice', () => {
  it('heals each roll plus the Constitution modifier and tracks the used dice', () => {
    // random 0.5 on a d10 rolls 6, on a d8 rolls 5; Con +2
    const result = spendHitDice(fighter, { 10: 2, 8: 1 }, () => 0.5);
    expect(result.rolls).toEqual([
      { sides: 10, value: 6 },
      { sides: 10, value: 6 },
      { sides: 8, value: 5 },
    ]);
    expect(result.healed).toBe(8 + 8 + 7);
    expect(result.sheet.hitPoints.current).toBe(33);
    expect(result.sheet.hitDiceUsed).toEqual({ '10': 2, '8': 1 });
  });

  it('stops at the maximum and at the dice that are left', () => {
    const result = spendHitDice({ ...fighter, hitDiceUsed: { '10': 2 } }, { 10: 5 }, () => 0.999);
    expect(result.rolls).toHaveLength(1);
    expect(result.sheet.hitDiceUsed).toEqual({ '10': 3 });
    const nearly = spendHitDice({ ...fighter, hitPoints: { current: 38, max: 40, temp: 0 } }, { 8: 2 }, () => 0.999);
    expect(nearly.sheet.hitPoints.current).toBe(40);
    expect(nearly.healed).toBe(2);
  });

  it('changes nothing when no die is spent', () => {
    expect(spendHitDice(fighter, {}).sheet).toBe(fighter);
  });
});

describe('regaining hit dice', () => {
  it('gives back half of the pool on a long rest, largest dice first, at least one', () => {
    const spent = { ...fighter, hitDiceUsed: { '10': 3, '8': 2 } };
    expect(regainHitDice(spent).hitDiceUsed).toEqual({ '8': 2, '10': 1 });
    const one = { ...newStatSheet('X'), hitDice: '1d8', hitDiceUsed: { '8': 1 } };
    expect(regainHitDice(one).hitDiceUsed).toBeUndefined();
    expect(regainHitDice(fighter)).toBe(fighter);
  });

  it('is part of a long rest only', () => {
    const spent = { ...fighter, hitDiceUsed: { '10': 3 } };
    expect(restSheet(spent, 'short').sheet.hitDiceUsed).toEqual({ '10': 3 });
    const long = restSheet(spent, 'long');
    expect(long.sheet.hitDiceUsed).toEqual({ '10': 1 });
    expect(long.restored).toContain('Hit dice');
  });
});

describe('hit dice rows', () => {
  it('writes the notation and the dice used', () => {
    expect(
      withHitDiceRows([
        { sides: 10, total: 3, left: 1 },
        { sides: 8, total: 2, left: 2 },
      ]),
    ).toEqual({ hitDice: '3d10 + 2d8', hitDiceUsed: { '10': 2 } });
    expect(withHitDiceRows([{ sides: 8, total: 0, left: 0 }])).toEqual({ hitDice: undefined, hitDiceUsed: undefined });
    expect(withHitDiceRows([{ sides: 8, total: 2, left: 9 }]).hitDiceUsed).toBeUndefined();
  });
});
