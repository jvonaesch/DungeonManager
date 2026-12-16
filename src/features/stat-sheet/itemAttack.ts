import type { AbilityKey, Attack, EquipmentItem, Spell, StatSheet } from '../../types/statSheet';
import { formatModifier, modifierOf, proficiencyOf, spellAttackBonus } from './abilities';

/**
 * An attack roll made from a weapon item ("Add attack roll" in an item's menu): damage from the item's `damage`
 * field, the ability from its properties, proficiency from the sheet's proficiency list.
 * See docs/ui/Stat Sheet View.md#Attacks from items
 */

/** Words that say "a weapon" without saying which: they never make a proficiency match on their own. */
const GENERIC = new Set(['weapon', 'melee', 'ranged', 'armor', 'item', 'gear']);

/** Lower-case words without punctuation, plural endings dropped ("Martial Weapons" -> martial, weapon). */
function words(text: string): string[] {
  return text
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w));
}

/**
 * Whether a proficiency of the sheet ("Martial Weapons", "Longswords") covers the item, by its name or one of its
 * tags: all words of the proficiency are in the term, or all words of the term (without generic ones like "weapon")
 * are in the proficiency. A tag `martial` matches *Martial Weapons*; the name *Longsword* matches *Longswords*.
 */
export function isProficientWith(
  proficiencies: readonly string[],
  item: Pick<EquipmentItem, 'name' | 'tags'>,
): boolean {
  return matchingProficiency(proficiencies, item) !== undefined;
}

/** The first proficiency of the sheet that covers the item (see `isProficientWith`), as it is written there. */
export function matchingProficiency(
  proficiencies: readonly string[],
  item: Pick<EquipmentItem, 'name' | 'tags'>,
): string | undefined {
  const terms = [item.name, ...(item.tags ?? [])].map(words).filter((w) => w.length > 0);
  return proficiencies.find((prof) => {
    const profWords = words(prof);
    if (profWords.length === 0) return false;
    return terms.some((term) => {
      if (profWords.every((w) => term.includes(w))) return true;
      const specific = term.filter((w) => !GENERIC.has(w));
      return specific.length > 0 && specific.every((w) => profWords.includes(w));
    });
  });
}

/** Whether the sheet has the *Martial Weapons* proficiency, which covers every weapon (simple ones too). */
export function hasMartialWeapons(proficiencies: readonly string[]): boolean {
  return martialWeapons(proficiencies) !== undefined;
}

/** The *Martial Weapons* proficiency as it is written on the sheet, if there is one. */
const martialWeapons = (proficiencies: readonly string[]): string | undefined =>
  proficiencies.find((p) => {
    const w = words(p);
    return w.includes('martial') && w.includes('weapon');
  });

/** Whether the item is a ranged weapon: a range such as 80/320, or a "ranged" tag. */
function isRanged(item: EquipmentItem): boolean {
  return /\d+\s*\/\s*\d+/.test(item.range ?? '') || !!item.tags?.some((t) => /\branged\b/i.test(t));
}

/** Whether the item has the finesse property (in its notes or tags). */
function isFinesse(item: EquipmentItem): boolean {
  return /\bfinesse\b/i.test(item.notes ?? '') || !!item.tags?.some((t) => /\bfinesse\b/i.test(t));
}

/** The ability an attack with the item uses: Dexterity for ranged weapons, the better of Strength and Dexterity for finesse ones. */
export function attackAbility(sheet: Pick<StatSheet, 'abilities'>, item: EquipmentItem): AbilityKey {
  if (isRanged(item)) return 'dex';
  if (isFinesse(item)) return modifierOf(sheet, 'dex') > modifierOf(sheet, 'str') ? 'dex' : 'str';
  return 'str';
}

/** Dice and damage type of an item's damage text ("1d8 slashing", "2d6+1 fire"); null without a damage text. */
export function parseItemDamage(text: string | undefined): { dice: string; type?: string } | null {
  const trimmed = text?.trim();
  if (!trimmed) return null;
  const match = /^(\d*d\d+)(?:\s*([+\-−])\s*(\d+))?\s*(.*)$/i.exec(trimmed);
  if (!match) return { dice: trimmed };
  const flat = match[2] ? (match[2] === '+' ? 1 : -1) * Number(match[3]) : 0;
  const type = match[4].trim().toLocaleLowerCase();
  return {
    dice: match[1].toLowerCase() + (flat ? formatModifier(flat).replace('−', '-') : ''),
    type: type || undefined,
  };
}

export interface ItemAttack {
  attack: Attack;
  /** Whether the sheet's proficiencies cover the item (the proficiency bonus is in `toHit`). */
  proficient: boolean;
  /** The proficiency of the sheet that covers it, as written there (for the *Proficient?* question). */
  matched?: string;
}

/** Whether an item can become an attack (it has a damage text). */
export const hasAttackDamage = (item: EquipmentItem): boolean => !!item.damage?.trim();

/**
 * The attack an item makes for the sheet: to hit = ability modifier + proficiency bonus when `proficient` (else the
 * automatic guess `isProficientWith`), damage = the item's dice plus the ability modifier.
 */
export function itemAttack(sheet: StatSheet, item: EquipmentItem, proficient?: boolean): ItemAttack | null {
  const damage = parseItemDamage(item.damage);
  if (!damage) return null;
  const matched = martialWeapons(sheet.proficiencies) ?? matchingProficiency(sheet.proficiencies, item);
  const guessed = matched !== undefined;
  const prof = proficient ?? guessed;
  const mod = modifierOf(sheet, attackAbility(sheet, item));
  const dice = /^\d*d\d+/.test(damage.dice) && mod !== 0 ? addFlat(damage.dice, mod) : damage.dice;
  const attack: Attack = {
    name: item.name,
    toHit: mod + (prof ? proficiencyOf(sheet) : 0),
    damage: dice,
  };
  if (damage.type) attack.damageType = damage.type;
  return { attack, proficient: guessed, ...(matched ? { matched } : {}) };
}

/** `1d8` + 3 -> `1d8+3`; `1d8+1` + 3 -> `1d8+4`. */
function addFlat(dice: string, mod: number): string {
  const match = /^(\d*d\d+)([+-]\d+)?$/.exec(dice);
  if (!match) return dice;
  const total = Number(match[2] ?? 0) + mod;
  return total === 0 ? match[1] : `${match[1]}${total > 0 ? '+' : '-'}${Math.abs(total)}`;
}

/** Whether a spell can become an attack (it has a damage text and the sheet has spellcasting). */
export const hasSpellAttackDamage = (sheet: Pick<StatSheet, 'spellcasting'>, spell: Pick<Spell, 'damage'>): boolean =>
  !!sheet.spellcasting && !!spell.damage?.trim();

/**
 * The attack a spell makes: to hit = the sheet's spell attack bonus, damage dice and type from the spell's damage
 * text (no ability modifier is added, as for spells in the rules). Null without spellcasting or a damage text.
 * See docs/ui/Stat Sheet View.md#Attacks from spells
 */
export function spellAttack(sheet: StatSheet, spell: Pick<Spell, 'name' | 'damage'>): Attack | null {
  const damage = parseItemDamage(spell.damage);
  if (!sheet.spellcasting || !damage) return null;
  const attack: Attack = {
    name: spell.name,
    toHit: spellAttackBonus(sheet, sheet.spellcasting.ability),
    damage: damage.dice,
  };
  if (damage.type) attack.damageType = damage.type;
  return attack;
}

/** The attack as a healing action: it heals, and has no attack roll and no damage type. */
export function asHealingAction(attack: Attack): Attack {
  const healing: Attack = { ...attack, healing: true };
  delete healing.toHit;
  delete healing.damageType;
  return healing;
}
