import { describe, expect, it } from 'vitest';
import {
  deathSaveOutcome,
  deathSavesAfterDamage,
  deathSavesAfterHpChange,
  deathSavesAfterRoll,
  isDead,
  isStable,
  justDied,
} from './deathSaves';

const hp = (current: number) => ({ current, max: 20, temp: 0 });

describe('death saves', () => {
  it('is dead after three failures', () => {
    expect(isDead(undefined)).toBe(false);
    expect(isDead({ successes: 2, failures: 2 })).toBe(false);
    expect(isDead({ successes: 0, failures: 3 })).toBe(true);
  });

  it('notices the third failure only once', () => {
    expect(justDied({ successes: 1, failures: 2 }, { successes: 1, failures: 3 })).toBe(true);
    expect(justDied({ successes: 1, failures: 3 }, { successes: 2, failures: 3 })).toBe(false);
    expect(justDied(undefined, { successes: 0, failures: 1 })).toBe(false);
  });

  it('resets when healed above 0 hit points', () => {
    const saves = { successes: 1, failures: 2 };
    expect(deathSavesAfterHpChange(hp(0), hp(5), saves)).toEqual({ successes: 0, failures: 0 });
    expect(deathSavesAfterHpChange(hp(0), hp(0), saves)).toBeUndefined();
    expect(deathSavesAfterHpChange(hp(3), hp(5), saves)).toBeUndefined();
    expect(deathSavesAfterHpChange(hp(0), hp(5), { successes: 0, failures: 0 })).toBeUndefined();
    expect(deathSavesAfterHpChange(hp(0), hp(5), undefined)).toBeUndefined();
  });
});

describe('death saves after damage', () => {
  const at = (current: number, temp = 0) => ({ current, max: 20, temp });

  it('kills outright when the damage left over at 0 HP reaches the maximum', () => {
    expect(deathSavesAfterDamage(at(5), 24, undefined)).toBeUndefined();
    expect(deathSavesAfterDamage(at(5), 25, undefined)).toEqual({ successes: 0, failures: 3 });
    expect(deathSavesAfterDamage(at(5, 5), 29, undefined)).toBeUndefined();
  });

  it('adds a failure for damage at 0 HP, all three for damage of the maximum', () => {
    expect(deathSavesAfterDamage(at(0), 3, { successes: 1, failures: 1 })).toEqual({ successes: 1, failures: 2 });
    expect(deathSavesAfterDamage(at(0), 20, { successes: 1, failures: 0 })).toEqual({ successes: 1, failures: 3 });
    expect(deathSavesAfterDamage(at(0), 3, { successes: 3, failures: 0 })).toEqual({ successes: 0, failures: 1 });
    expect(deathSavesAfterDamage(at(0, 5), 5, undefined)).toBeUndefined();
    expect(deathSavesAfterDamage(at(0), 5, { successes: 0, failures: 3 })).toBeUndefined();
  });
});

describe('death save rolls', () => {
  it('reads natural 20 and 1, and 10 as the threshold', () => {
    expect([20, 10, 9, 1].map(deathSaveOutcome)).toEqual(['regain', 'success', 'failure', 'double-failure']);
  });

  it('counts from the saves before the roll', () => {
    const base = { successes: 1, failures: 2 };
    expect(deathSavesAfterRoll(base, 12)).toEqual({ successes: 2, failures: 2 });
    expect(deathSavesAfterRoll(base, 1)).toEqual({ successes: 1, failures: 3 });
    expect(deathSavesAfterRoll(base, 20)).toEqual({ successes: 0, failures: 0 });
    expect(isStable(deathSavesAfterRoll({ successes: 2, failures: 0 }, 15))).toBe(true);
  });
});
