import { describe, expect, it } from 'vitest';
import { parseNotation, readableNotation } from './notation';
import { rollHeading } from './rollHeading';

const dice = (text: string) => {
  const parsed = parseNotation(text);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.dice;
};

describe('readable notation', () => {
  it('names advantage, disadvantage and keep rules', () => {
    expect(readableNotation(dice('2d20kh1 + 5'))).toBe('Advantage + 5');
    expect(readableNotation(dice('2d20kl1 - 1'))).toBe('Disadvantage − 1');
    expect(readableNotation(dice('4d6kh3'))).toBe('4d6 keep highest 3');
    expect(readableNotation(dice('1d8 + 2d6 + 3'))).toBe('1d8 + 2d6 + 3');
  });
});

describe('roll heading', () => {
  it('shows what was pressed as the title and the character as the first subtitle', () => {
    expect(rollHeading({ dice: dice('1d20 + 3'), label: 'Aria · Dexterity check' })).toEqual({
      title: 'Dexterity check',
      character: 'Aria',
      detail: '1d20 + 3',
    });
  });

  it('has no character for labels without one', () => {
    expect(rollHeading({ dice: dice('2d6'), label: 'Fire damage' })).toEqual({ title: 'Fire damage', detail: '2d6' });
  });

  it('uses the roll in words as the title when nothing names it', () => {
    expect(rollHeading({ dice: dice('4d6kh3') })).toEqual({ title: '4d6 keep highest 3' });
  });

  it('keeps title and character for a common roll that keeps the name, describing the new roll', () => {
    expect(rollHeading({ dice: dice('2d20kh1 + 3'), label: 'Aria · Stealth', extra: 'Advantage' })).toEqual({
      title: 'Stealth',
      character: 'Aria',
      detail: 'Advantage + 3',
    });
    expect(rollHeading({ dice: dice('1d20 + 1d4 + 3'), label: 'Aria · Attack', extra: 'Bless' }).detail).toBe(
      'Bless · 1d20 + 1d4 + 3',
    );
  });

  it("shows a common roll's name as the title", () => {
    expect(rollHeading({ dice: dice('8d6'), title: 'Fireball' })).toEqual({ title: 'Fireball', detail: '8d6' });
  });
});
