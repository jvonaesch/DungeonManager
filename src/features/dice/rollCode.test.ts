import { describe, expect, it } from 'vitest';
import { addRollButtons, parseRollCode } from './rollCode';

describe('parseRollCode', () => {
  it('reads notation with the dice: prefix', () => {
    const roll = parseRollCode('dice: 2d6+3');
    expect(roll?.dice).toEqual({ groups: [{ count: 2, sides: 6 }], modifier: 3 });
    expect(roll?.label).toBeUndefined();
  });

  it('reads a label after the bar and accepts roll: and advantage', () => {
    expect(parseRollCode('roll: d20 + 5 | Longbow attack')).toMatchObject({
      notation: 'd20 + 5',
      label: 'Longbow attack',
    });
    expect(parseRollCode('dice: adv')?.dice.groups[0]).toMatchObject({ count: 2, sides: 20 });
  });

  it('is null for other code and unreadable notation', () => {
    expect(parseRollCode('2d6')).toBeNull();
    expect(parseRollCode('dice: banana')).toBeNull();
    expect(parseRollCode('dice:')).toBeNull();
  });
});

describe('addRollButtons', () => {
  it('wraps dice strings of prose in roll codes', () => {
    expect(addRollButtons('It deals 2d8 + 3 fire damage, or d20 on a 1d6−1.')).toBe(
      'It deals `dice: 2d8+3` fire damage, or `dice: d20` on a `dice: 1d6-1`.',
    );
  });

  it('leaves existing code, words and non-dice alone', () => {
    expect(addRollButtons('Already `dice: 1d4` here, Add8, a 5d, 3 days')).toBe(
      'Already `dice: 1d4` here, Add8, a 5d, 3 days',
    );
  });
});
