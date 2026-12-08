import type { AbilityKey, StatSheet } from '../../types/statSheet';
import { formatModifier } from '../dice/notation';

/** Ability scores, skills and the bonuses derived from them. See docs/data/Stat Sheet Format.md#Derived values */
export { formatModifier };

/** Standard D&D ability modifier: floor((score - 10) / 2). */
export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export const ABILITY_ORDER: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export const ABILITY_NAMES: Record<AbilityKey, string> = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
};

export interface SkillInfo {
  /** Key used in the file's `skills` object. */
  id: string;
  name: string;
  ability: AbilityKey;
}

/** The 18 skills of the D&D 5e character sheet, in sheet order. */
export const SKILLS: SkillInfo[] = [
  { id: 'acrobatics', name: 'Acrobatics', ability: 'dex' },
  { id: 'animalHandling', name: 'Animal Handling', ability: 'wis' },
  { id: 'arcana', name: 'Arcana', ability: 'int' },
  { id: 'athletics', name: 'Athletics', ability: 'str' },
  { id: 'deception', name: 'Deception', ability: 'cha' },
  { id: 'history', name: 'History', ability: 'int' },
  { id: 'insight', name: 'Insight', ability: 'wis' },
  { id: 'intimidation', name: 'Intimidation', ability: 'cha' },
  { id: 'investigation', name: 'Investigation', ability: 'int' },
  { id: 'medicine', name: 'Medicine', ability: 'wis' },
  { id: 'nature', name: 'Nature', ability: 'int' },
  { id: 'perception', name: 'Perception', ability: 'wis' },
  { id: 'performance', name: 'Performance', ability: 'cha' },
  { id: 'persuasion', name: 'Persuasion', ability: 'cha' },
  { id: 'religion', name: 'Religion', ability: 'int' },
  { id: 'sleightOfHand', name: 'Sleight of Hand', ability: 'dex' },
  { id: 'stealth', name: 'Stealth', ability: 'dex' },
  { id: 'survival', name: 'Survival', ability: 'wis' },
];

type Sheet = Pick<StatSheet, 'abilities' | 'proficiencyBonus'>;

export function modifierOf(sheet: Sheet, ability: AbilityKey): number {
  return abilityModifier(sheet.abilities[ability]);
}

export function savingThrowBonus(
  sheet: Sheet & Pick<StatSheet, 'savingThrowProficiencies'>,
  ability: AbilityKey,
): number {
  const proficient = sheet.savingThrowProficiencies.includes(ability);
  return modifierOf(sheet, ability) + (proficient ? sheet.proficiencyBonus : 0);
}

/** Ability modifier plus proficiency (1×) or expertise (2×). */
export function skillBonus(sheet: Sheet & Pick<StatSheet, 'skills'>, skill: SkillInfo): number {
  return modifierOf(sheet, skill.ability) + (sheet.skills[skill.id] ?? 0) * sheet.proficiencyBonus;
}

export function initiativeBonus(sheet: Sheet & Pick<StatSheet, 'initiativeBonus'>): number {
  return modifierOf(sheet, 'dex') + (sheet.initiativeBonus ?? 0);
}

export function passivePerception(sheet: Sheet & Pick<StatSheet, 'skills'>): number {
  return (
    10 +
    skillBonus(
      sheet,
      SKILLS.find((s) => s.id === 'perception')!,
    )
  );
}

export function spellSaveDc(sheet: Sheet, ability: AbilityKey): number {
  return 8 + sheet.proficiencyBonus + modifierOf(sheet, ability);
}

export function spellAttackBonus(sheet: Sheet, ability: AbilityKey): number {
  return sheet.proficiencyBonus + modifierOf(sheet, ability);
}
