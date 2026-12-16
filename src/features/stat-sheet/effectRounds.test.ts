import { describe, expect, it } from 'vitest';
import { isExpired, passRounds, pruneEffectRounds, roundsLeft, withRoundsLeft, withoutExpired } from './effectRounds';

describe('effect rounds', () => {
  it('reads rounds left, never below 0', () => {
    expect(roundsLeft({ Bless: 3 }, 'Bless')).toBe(3);
    expect(roundsLeft({ Bless: -2 }, 'Bless')).toBe(0);
    expect(roundsLeft({ Bless: 3 }, 'Hex')).toBeNull();
    expect(roundsLeft(undefined, 'Hex')).toBeNull();
    expect(isExpired({ Bless: 0 }, 'Bless')).toBe(true);
    expect(isExpired({ Bless: 1 }, 'Bless')).toBe(false);
  });

  it('sets and clears a duration', () => {
    expect(withRoundsLeft(undefined, 'Bless', 10)).toEqual({ Bless: 10 });
    expect(withRoundsLeft({ Bless: 10 }, 'Bless', null)).toBeUndefined();
    expect(withRoundsLeft({ Bless: 10, Hex: 2 }, 'Hex', null)).toEqual({ Bless: 10 });
  });

  it('drops durations of removed effects', () => {
    expect(pruneEffectRounds({ Bless: 3, Hex: 1 }, ['Hex'])).toEqual({ Hex: 1 });
    expect(pruneEffectRounds({ Bless: 3 }, [])).toBeUndefined();
    expect(pruneEffectRounds(undefined, ['Bless'])).toBeUndefined();
  });

  it('counts down and back up again, so going back restores an expired effect', () => {
    const start = { Bless: 1 };
    expect(passRounds(start, 0)).toBe(start);
    expect(passRounds(undefined, 1)).toBeUndefined();
    const later = passRounds(start, 3);
    expect(roundsLeft(later, 'Bless')).toBe(0);
    expect(roundsLeft(passRounds(later, -2), 'Bless')).toBe(0);
    expect(roundsLeft(passRounds(later, -3), 'Bless')).toBe(1);
  });

  it('drops expired effects with their durations', () => {
    const effects = ['Bless', 'Hex', 'Prone'];
    expect(withoutExpired(effects, { Bless: 0, Hex: 2 })).toEqual({
      statusEffects: ['Hex', 'Prone'],
      effectRounds: { Hex: 2 },
    });
    expect(withoutExpired(effects, { Hex: 2 }).statusEffects).toBe(effects);
    expect(withoutExpired(['Bless'], { Bless: -1 })).toEqual({ statusEffects: [], effectRounds: undefined });
  });
});
