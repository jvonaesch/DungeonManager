import { describe, expect, it } from 'vitest';
import { checkAfterDamage, concentrationDc, damageTaken, savePassed } from './concentration';

const hp = (current: number, temp = 0) => ({ current, max: 30, temp });

describe('concentration', () => {
  it('uses DC 10 or half the damage, up to 30', () => {
    expect(concentrationDc(1)).toBe(10);
    expect(concentrationDc(21)).toBe(10);
    expect(concentrationDc(22)).toBe(11);
    expect(concentrationDc(45)).toBe(22);
    expect(concentrationDc(200)).toBe(30);
  });

  it('counts temporary hit points as damage taken', () => {
    expect(damageTaken(hp(20, 5), hp(18, 0))).toBe(7);
    expect(damageTaken(hp(10), hp(15))).toBe(0);
  });

  it('only asks for a save while concentrating and after damage', () => {
    expect(checkAfterDamage(null, hp(20), hp(10))).toBeNull();
    expect(checkAfterDamage('Bless', hp(10), hp(20))).toBeNull();
    expect(checkAfterDamage('Bless', hp(30), hp(6))).toEqual({ kind: 'save', damage: 24, dc: 12, result: null });
  });

  it('asks a downed or dead participant to end concentration instead of a save', () => {
    expect(checkAfterDamage('Bless', hp(0), hp(0, 0), true)).toBeNull();
    expect(checkAfterDamage('Bless', hp(5), hp(0))).toEqual({ kind: 'down', dead: false });
    expect(checkAfterDamage('Bless', hp(5, 3), hp(0, 1), true)).toEqual({ kind: 'down', dead: true });
    expect(checkAfterDamage(null, hp(5), hp(0))).toBeNull();
  });

  it('passes on a total equal to or above the DC', () => {
    expect(savePassed({ kind: 'save', damage: 5, dc: 10, result: null })).toBeNull();
    expect(savePassed({ kind: 'save', damage: 5, dc: 10, result: 10 })).toBe(true);
    expect(savePassed({ kind: 'save', damage: 5, dc: 10, result: 9 })).toBe(false);
  });
});
