import { describe, expect, it } from 'vitest';
import { dice } from './dice';
import { describeKeep, formatModifier, formatNotation, parseNotation } from './notation';

describe('formatNotation', () => {
  it('leaves out a zero modifier', () => {
    expect(formatNotation(dice(1, 20))).toBe('1d20');
  });

  it('shows the sign of the modifier', () => {
    expect(formatNotation(dice(2, 6, 3))).toBe('2d6 + 3');
    expect(formatNotation(dice(1, 8, -1))).toBe('1d8 − 1');
  });

  it('joins mixed dice and shows keep rules', () => {
    expect(
      formatNotation({
        groups: [
          { count: 1, sides: 8 },
          { count: 4, sides: 6, keep: { mode: 'highest', count: 3 } },
        ],
        modifier: 2,
      }),
    ).toBe('1d8 + 4d6kh3 + 2');
  });
});

describe('formatModifier', () => {
  it('always shows a sign', () => {
    expect(formatModifier(2)).toBe('+2');
    expect(formatModifier(0)).toBe('+0');
    expect(formatModifier(-4)).toBe('−4');
  });
});

describe('parseNotation', () => {
  const parse = (text: string) => {
    const result = parseNotation(text);
    if (!result.ok) throw new Error(result.error);
    return result.dice;
  };

  it('reads simple rolls', () => {
    expect(parse('2d6+3')).toEqual(dice(2, 6, 3));
    expect(parse('d20')).toEqual(dice(1, 20));
    expect(parse(' 1D8 - 1 ')).toEqual(dice(1, 8, -1));
    expect(parse('d%')).toEqual(dice(1, 100));
    expect(parse('1d20 + 2 + 3')).toEqual(dice(1, 20, 5));
  });

  it('reads mixed dice', () => {
    expect(parse('1d8 + 2d6 + 1')).toEqual({
      groups: [
        { count: 1, sides: 8 },
        { count: 2, sides: 6 },
      ],
      modifier: 1,
    });
  });

  it('reads two dice separated by a space as a plus', () => {
    const parse = (text: string) => {
      const r = parseNotation(text);
      if (!r.ok) throw new Error(r.error);
      return r.dice;
    };
    expect(parse('2d6 1d8')).toEqual(parse('2d6+1d8'));
    expect(parse('d20  4d6kh3  d4 +2').groups).toHaveLength(3);
    expect(parse('d20 adv')).toEqual(parse('d20adv'));
    expect(parse('1d20 adv 1d6').groups).toHaveLength(2);
  });

  it('reads keep and drop rules', () => {
    expect(parse('4d6kh3').groups[0].keep).toEqual({ mode: 'highest', count: 3 });
    expect(parse('2d20ke1').groups[0].keep).toEqual({ mode: 'extreme', count: 1 });
    expect(parse('2d20ke').groups[0].keep).toEqual({ mode: 'extreme', count: 1 });
    expect(formatNotation(parse('2d20ke1 + 3'))).toBe('2d20ke1 + 3');
    expect(parse('4d6dl1').groups[0].keep).toEqual({ mode: 'highest', count: 3 });
    expect(parse('3d20kl1').groups[0].keep).toEqual({ mode: 'lowest', count: 1 });
    expect(parse('2d20k').groups[0].keep).toEqual({ mode: 'highest', count: 1 });
    // Keeping every die is the same as no rule.
    expect(parse('2d6kh2').groups[0].keep).toBeUndefined();
  });

  it('reads advantage and disadvantage', () => {
    const adv = { count: 2, sides: 20, keep: { mode: 'highest', count: 1 } };
    expect(parse('adv+5')).toEqual({ groups: [adv], modifier: 5 });
    expect(parse('d20 adv + 5')).toEqual({ groups: [adv], modifier: 5 });
    expect(parse('1d20 disadvantage').groups[0].keep).toEqual({ mode: 'lowest', count: 1 });
    expect(describeKeep(parse('adv').groups[0])).toBe('Advantage');
    expect(describeKeep(parse('4d6kh3').groups[0])).toBe('Keep highest 3');
    expect(describeKeep(parse('2d20ke1').groups[0])).toBe('Emphasis roll');
    expect(describeKeep(parse('4d6ke2').groups[0])).toBe('Keep most extreme 2');
  });

  it('reads x as the modifier of the previous roll', () => {
    const adv = { count: 2, sides: 20, keep: { mode: 'highest', count: 1 } };
    const withPrevious = (text: string, previousModifier: number) => {
      const result = parseNotation(text, { previousModifier });
      if (!result.ok) throw new Error(result.error);
      return result.dice;
    };
    expect(withPrevious('2d20kh1 + x', 5)).toEqual({ groups: [adv], modifier: 5 });
    expect(withPrevious('adv+X', -2)).toEqual({ groups: [adv], modifier: -2 });
    expect(withPrevious('1d20 + x + 2', 3).modifier).toBe(5);
    expect(withPrevious('1d20 − x', 3).modifier).toBe(-3);
    // Without a previous roll, x counts as 0.
    expect(parse('2d20kl1 + x')).toEqual({ groups: [{ ...adv, keep: { mode: 'lowest', count: 1 } }], modifier: 0 });
    expect(parseNotation('1d20 + x + 1', { previousModifier: 99 })).toMatchObject({ ok: false });
    expect(parseNotation('x', { previousModifier: 3 })).toMatchObject({ ok: false });
    expect(parseNotation('1d20 + x + x', { previousModifier: 3 })).toMatchObject({
      ok: false,
      error: expect.stringContaining('once'),
    });
  });

  it('reads any die size from d1 to d1000', () => {
    expect(parse('2d7 + 1')).toEqual({ groups: [{ count: 2, sides: 7 }], modifier: 1 });
    expect(parse('d3').groups[0].sides).toBe(3);
    expect(parse('2d1').groups[0].sides).toBe(1);
    expect(parse('1d1000').groups[0].sides).toBe(1000);
    expect(formatNotation(parse('3d30kh1'))).toBe('3d30kh1');
  });

  it('explains what is wrong', () => {
    expect(parseNotation('').ok).toBe(false);
    expect(parseNotation('2d0')).toMatchObject({ ok: false, error: expect.stringContaining('d0') });
    expect(parseNotation('1d1001')).toMatchObject({ ok: false, error: expect.stringContaining('1000') });
    expect(parseNotation('5')).toMatchObject({ ok: false, error: expect.stringContaining('at least one die') });
    expect(parseNotation('1d20 - 1d4')).toMatchObject({ ok: false });
    expect(parseNotation('30d6')).toMatchObject({ ok: false, error: expect.stringContaining('20') });
    expect(parseNotation('2d6kh0')).toMatchObject({ ok: false });
    expect(parseNotation('fireball')).toMatchObject({ ok: false });
  });
});
