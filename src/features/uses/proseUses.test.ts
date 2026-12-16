import { describe, expect, it } from 'vitest';
import { parseUseCode } from './useCode';
import { addUseButtons } from './proseUses';

describe('addUseButtons', () => {
  it('wraps actions of the turn named with an article', () => {
    expect(addUseButtons('As a bonus action, you can Dash. You can use your reaction or an action.')).toBe(
      'As a `bonus action`, you can Dash. You can use your `reaction` or an `action`.',
    );
  });

  it('leaves named actions, negations and existing code alone', () => {
    const plain = 'Take the Attack action, no action, `bonus action`, Reactions, any action.';
    expect(addUseButtons(plain)).toBe(plain);
  });

  it('adds a spell slot button with the lowest level', () => {
    expect(addUseButtons('You can expend a spell slot of 2nd level or higher to heal.')).toBe(
      'You can expend a spell slot of 2nd level (`spell: 2`) or higher to heal.',
    );
    expect(addUseButtons('Expending a 3rd-level spell slot')).toBe('Expending a 3rd-level spell slot (`spell: 3`)');
  });

  it('adds a resource button for usage limits and charges of a named resource', () => {
    expect(addUseButtons('You can do this once per long rest. Twice per day is not repeated.', 'Rage')).toBe(
      'You can do this once per long rest (`resource: Rage`). Twice per day is not repeated.',
    );
    expect(addUseButtons('The staff can expend 3 charges to cast it.', 'Staff')).toBe(
      'The staff can expend 3 charges (`resource: Staff; 3`) to cast it.',
    );
    expect(addUseButtons('Once per day.')).toBe('Once per day.');
  });

  it('writes codes that the spending parser reads', () => {
    const codes = [
      ...addUseButtons('As a reaction, expend a spell slot. 2 times per day.', 'Ward').matchAll(/`([^`]+)`/g),
    ];
    expect(codes.map((m) => parseUseCode(m[1])?.kind)).toEqual(['turn', 'slot', 'resource']);
  });
});
