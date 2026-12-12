import { describe, expect, it } from 'vitest';
import { parseRollCode } from './rollCode';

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
