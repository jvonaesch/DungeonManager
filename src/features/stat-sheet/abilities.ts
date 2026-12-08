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

type Sheet = Pick<StatSheet, 'abilities' | 'proficiencyBonus'> &
  Partial<Pick<StatSheet, 'kind' | 'classes' | 'challengeRating'>>;

/** Challenge rating as a number ("1/4" -> 0.25), or null when it cannot be read. */
export function parseChallengeRating(cr: string | undefined): number | null {
  const text = cr?.trim();
  if (!text) return null;
  const fraction = /^(\d+)\s*\/\s*(\d+)$/.exec(text);
  if (fraction) return Number(fraction[2]) > 0 ? Number(fraction[1]) / Number(fraction[2]) : null;
  return /^\d+(\.\d+)?$/.test(text) ? Number(text) : null;
}

/**
 * Proficiency bonus by the 5e tables: +2 at character level 1–4 or CR 0–4, +1 every 4 levels or CR.
 * Null when there is nothing to derive it from (a creature without a readable CR, a character without classes).
 */
export function derivedProficiencyBonus(
  sheet: Partial<Pick<StatSheet, 'kind' | 'classes' | 'challengeRating'>>,
): number | null {
  if (sheet.kind === 'creature') {
    const cr = parseChallengeRating(sheet.challengeRating);
    return cr === null ? null : 2 + Math.floor((Math.max(cr, 1) - 1) / 4);
  }
  const level = (sheet.classes ?? []).reduce((sum, c) => sum + c.level, 0);
  return level > 0 ? 2 + Math.floor((Math.min(level, 20) - 1) / 4) : null;
}

/** The sheet's proficiency bonus, else the derived one, else +2. */
export function proficiencyOf(sheet: Sheet): number {
  return sheet.proficiencyBonus ?? derivedProficiencyBonus(sheet) ?? 2;
}

export function modifierOf(sheet: Sheet, ability: AbilityKey): number {
  return abilityModifier(sheet.abilities[ability]);
}

type SaveSheet = Sheet & Pick<StatSheet, 'savingThrowProficiencies'> & Partial<Pick<StatSheet, 'savingThrowOverrides'>>;
type SkillSheet = Sheet & Pick<StatSheet, 'skills'> & Partial<Pick<StatSheet, 'skillOverrides'>>;

/** What a saving throw adds to the ability modifier: the manual value, else the proficiency bonus if proficient. */
export function savingThrowProficiency(sheet: SaveSheet, ability: AbilityKey): number {
  const manual = sheet.savingThrowOverrides?.[ability];
  if (manual !== undefined) return manual;
  return sheet.savingThrowProficiencies.includes(ability) ? proficiencyOf(sheet) : 0;
}

export function savingThrowBonus(sheet: SaveSheet, ability: AbilityKey): number {
  return modifierOf(sheet, ability) + savingThrowProficiency(sheet, ability);
}

/** What a skill adds to the ability modifier: the manual value, else proficiency (1×) or expertise (2×). */
export function skillProficiency(sheet: SkillSheet, skillId: string): number {
  return sheet.skillOverrides?.[skillId] ?? (sheet.skills[skillId] ?? 0) * proficiencyOf(sheet);
}

export function skillBonus(sheet: SkillSheet, skill: SkillInfo): number {
  return modifierOf(sheet, skill.ability) + skillProficiency(sheet, skill.id);
}

/**
 * Whether a saving throw counts as set (listed when un-set proficiencies are hidden).
 * Creatures use plain numbers, so any non-zero value; characters the proficiency mark or a manual value.
 */
export function isSavingThrowSet(sheet: SaveSheet, ability: AbilityKey): boolean {
  if (sheet.kind === 'creature') return savingThrowProficiency(sheet, ability) !== 0;
  return sheet.savingThrowProficiencies.includes(ability) || sheet.savingThrowOverrides?.[ability] !== undefined;
}

/** Whether a skill counts as set, see `isSavingThrowSet`. */
export function isSkillSet(sheet: SkillSheet, skillId: string): boolean {
  if (sheet.kind === 'creature') return skillProficiency(sheet, skillId) !== 0;
  return sheet.skills[skillId] !== undefined || sheet.skillOverrides?.[skillId] !== undefined;
}

/** Without a key the record is left out, so files stay tidy. */
function withEntry(
  record: Partial<Record<string, number>> | undefined,
  key: string,
  value: number | undefined,
): Record<string, number> | undefined {
  const next = { ...record } as Record<string, number>;
  if (value === undefined) delete next[key];
  else next[key] = value;
  return Object.keys(next).length ? next : undefined;
}

/** Sets or clears (undefined) a character's manual skill value; the proficiency mark stays as it is. */
export function withSkillOverride(sheet: StatSheet, skillId: string, value: number | undefined): Partial<StatSheet> {
  return { skillOverrides: withEntry(sheet.skillOverrides, skillId, value) };
}

/**
 * Creatures: sets a skill's value. 0 clears it (not proficient, hidden), anything else marks it proficient
 * and stores the number, so the sheet keeps working with the plain proficiency fields too.
 */
export function withCreatureSkill(sheet: StatSheet, skillId: string, value: number): Partial<StatSheet> {
  const skills = { ...sheet.skills };
  if (value === 0) delete skills[skillId];
  else skills[skillId] ??= 1;
  return { skills, skillOverrides: withEntry(sheet.skillOverrides, skillId, value === 0 ? undefined : value) };
}

/** Creatures: sets a saving throw's value, see `withCreatureSkill`. */
export function withCreatureSavingThrow(sheet: StatSheet, ability: AbilityKey, value: number): Partial<StatSheet> {
  const others = sheet.savingThrowProficiencies.filter((k) => k !== ability);
  return {
    savingThrowProficiencies: value === 0 ? others : ABILITY_ORDER.filter((k) => k === ability || others.includes(k)),
    savingThrowOverrides: withEntry(sheet.savingThrowOverrides, ability, value === 0 ? undefined : value) as
      StatSheet['savingThrowOverrides'] | undefined,
  };
}

export function initiativeBonus(sheet: Sheet & Pick<StatSheet, 'initiativeBonus'>): number {
  return modifierOf(sheet, 'dex') + (sheet.initiativeBonus ?? 0);
}

export function passivePerception(sheet: SkillSheet): number {
  return (
    10 +
    skillBonus(
      sheet,
      SKILLS.find((s) => s.id === 'perception')!,
    )
  );
}

export function spellSaveDc(sheet: Sheet, ability: AbilityKey): number {
  return 8 + proficiencyOf(sheet) + modifierOf(sheet, ability);
}

export function spellAttackBonus(sheet: Sheet, ability: AbilityKey): number {
  return proficiencyOf(sheet) + modifierOf(sheet, ability);
}

/** Saving throws and skills without proficiency are listed in view mode unless hidden (per sheet, else Settings). */
export function showsUnsetProficiencies(sheet: Pick<StatSheet, 'showUnsetProficiencies'>, fallback: boolean): boolean {
  return sheet.showUnsetProficiencies ?? fallback;
}

/** Death saves reset when a character is healed above 0 hit points. */
export function withHitPoints(sheet: StatSheet, hitPoints: StatSheet['hitPoints']): Partial<StatSheet> {
  const healed = sheet.hitPoints.current <= 0 && hitPoints.current > 0;
  const saves = sheet.deathSaves;
  return healed && saves && (saves.successes || saves.failures)
    ? { hitPoints, deathSaves: { successes: 0, failures: 0 } }
    : { hitPoints };
}
