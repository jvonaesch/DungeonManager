import { describe, expect, it } from 'vitest';
import { deathSavesAfterHpChange, isDead, justDied } from './deathSaves';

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
