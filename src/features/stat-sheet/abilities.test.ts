import { describe, expect, it } from 'vitest';
import {
  abilityModifier,
  derivedProficiencyBonus,
  formatModifier,
  initiativeBonus,
  isSkillSet,
  parseChallengeRating,
  passivePerception,
  proficiencyOf,
  isSaveSet,
  savingThrowBonus,
  withSaveOverride,
  skillBonus,
  SKILLS,
  spellAttackBonus,
  spellSaveDc,
  withHitPoints,
  withSkillOverride,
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

describe('proficiency bonus', () => {
  it('reads challenge ratings, including fractions', () => {
    expect(parseChallengeRating('1/4')).toBe(0.25);
    expect(parseChallengeRating(' 12 ')).toBe(12);
    expect(parseChallengeRating('high')).toBeNull();
    expect(parseChallengeRating(undefined)).toBeNull();
  });

  it.each([
    ['1/8', 2],
    ['4', 2],
    ['5', 3],
    ['17', 6],
    ['30', 9],
  ])('CR %s gives +%i', (cr, bonus) => {
    expect(derivedProficiencyBonus({ kind: 'creature', challengeRating: cr })).toBe(bonus);
  });

  it('derives it from the total character level', () => {
    expect(derivedProficiencyBonus({ kind: 'character', classes: [{ name: 'Ranger', level: 3 }] })).toBe(2);
    expect(
      derivedProficiencyBonus({
        kind: 'character',
        classes: [
          { name: 'Fighter', level: 5 },
          { name: 'Rogue', level: 4 },
        ],
      }),
    ).toBe(4);
    expect(derivedProficiencyBonus({ kind: 'character' })).toBeNull();
  });

  it('prefers the value from the file and falls back to +2', () => {
    const base = newStatSheet('X');
    expect(proficiencyOf({ ...base, kind: 'creature', challengeRating: '9', proficiencyBonus: 7 })).toBe(7);
    expect(proficiencyOf({ ...base, kind: 'creature', challengeRating: '9', proficiencyBonus: undefined })).toBe(4);
    expect(proficiencyOf({ ...base, kind: 'creature', proficiencyBonus: undefined })).toBe(2);
  });
});

describe('withHitPoints', () => {
  const down = {
    ...newStatSheet('Aria'),
    hitPoints: { current: 0, max: 20, temp: 0 },
    deathSaves: { successes: 2, failures: 1 },
  };

  it('resets death saves when healed above 0', () => {
    expect(withHitPoints(down, { current: 5, max: 20, temp: 0 })).toEqual({
      hitPoints: { current: 5, max: 20, temp: 0 },
      deathSaves: { successes: 0, failures: 0 },
    });
  });

  it('keeps death saves otherwise', () => {
    expect(withHitPoints(down, { current: 0, max: 20, temp: 3 })).toEqual({
      hitPoints: { current: 0, max: 20, temp: 3 },
    });
  });
});

describe('manual proficiency values', () => {
  const stealth = SKILLS.find((s) => s.id === 'stealth')!;
  const base = { ...newStatSheet('X'), abilities: { str: 10, dex: 14, con: 10, int: 10, wis: 10, cha: 10 } };

  it('replaces the proficiency bonus of one skill', () => {
    const sheet = { ...base, skills: { stealth: 2 as const }, skillOverrides: { stealth: 1 } };
    expect(skillBonus(sheet, stealth)).toBe(3); // Dex +2, manual +1 instead of 2 × 2
    expect(isSkillSet({ ...base, skillOverrides: { stealth: 0 } }, 'stealth')).toBe(true);
    expect(withSkillOverride(sheet, 'stealth', undefined)).toEqual({ skillOverrides: undefined });
    expect(withSkillOverride(base, 'stealth', 1)).toEqual({ skillOverrides: { stealth: 1 } });
  });
});

describe('manual saving throw values', () => {
  const base = { ...newStatSheet('X'), abilities: { str: 10, dex: 14, con: 10, int: 10, wis: 10, cha: 10 } };

  it('replaces the proficiency bonus of one saving throw', () => {
    const sheet = { ...base, savingThrowProficiencies: ['dex' as const], savingThrowOverrides: { dex: 5, wis: 1 } };
    expect(savingThrowBonus(sheet, 'dex')).toBe(7); // Dex +2, manual +5 instead of the proficiency bonus
    expect(savingThrowBonus(sheet, 'wis')).toBe(1); // manual value without proficiency
    expect(savingThrowBonus(sheet, 'str')).toBe(0);
    expect(isSaveSet(sheet, 'wis')).toBe(true);
    expect(isSaveSet(sheet, 'str')).toBe(false);
    expect(withSaveOverride(sheet, 'dex', undefined)).toEqual({ savingThrowOverrides: { wis: 1 } });
    expect(withSaveOverride(base, 'dex', 1)).toEqual({ savingThrowOverrides: { dex: 1 } });
    expect(withSaveOverride({ ...base, savingThrowOverrides: { dex: 1 } }, 'dex', undefined)).toEqual({
      savingThrowOverrides: undefined,
    });
  });
});
