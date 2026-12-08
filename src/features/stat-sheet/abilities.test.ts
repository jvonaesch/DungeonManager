import { describe, expect, it } from 'vitest';
import {
  abilityModifier,
  formatModifier,
  initiativeBonus,
  passivePerception,
  savingThrowBonus,
  skillBonus,
  SKILLS,
  spellAttackBonus,
  spellSaveDc,
} from './abilities';
import { newStatSheet } from '../../types/statSheet';

describe('abilityModifier', () => {
  it.each([
    [1, -5],
    [9, -1],
    [10, 0],
    [11, 0],
    [17, 3],
    [20, 5],
  ])('score %i gives %i', (score, modifier) => {
    expect(abilityModifier(score)).toBe(modifier);
  });
});

describe('formatModifier', () => {
  it('prefixes non-negative values with +', () => {
    expect(formatModifier(0)).toBe('+0');
    expect(formatModifier(3)).toBe('+3');
    expect(formatModifier(-2)).toBe('−2');
  });
});

describe('derived bonuses', () => {
  const sheet = {
    ...newStatSheet('Aria'),
    proficiencyBonus: 2,
    abilities: { str: 12, dex: 17, con: 14, int: 10, wis: 15, cha: 11 },
    savingThrowProficiencies: ['dex' as const],
    skills: { perception: 1 as const, survival: 2 as const },
    initiativeBonus: 5,
  };
  const skill = (id: string) => SKILLS.find((s) => s.id === id)!;

  it('adds proficiency to proficient saves only', () => {
    expect(savingThrowBonus(sheet, 'dex')).toBe(5);
    expect(savingThrowBonus(sheet, 'str')).toBe(1);
  });

  it('adds proficiency once, or twice for expertise', () => {
    expect(skillBonus(sheet, skill('stealth'))).toBe(3);
    expect(skillBonus(sheet, skill('perception'))).toBe(4);
    expect(skillBonus(sheet, skill('survival'))).toBe(6);
  });

  it('derives initiative, passive perception and spell numbers', () => {
    expect(initiativeBonus(sheet)).toBe(8);
    expect(passivePerception(sheet)).toBe(14);
    expect(spellSaveDc(sheet, 'wis')).toBe(12);
    expect(spellAttackBonus(sheet, 'wis')).toBe(4);
  });

  it('lists all 18 skills', () => {
    expect(SKILLS).toHaveLength(18);
    expect(new Set(SKILLS.map((s) => s.id)).size).toBe(18);
  });
});
