import type { AbilityKey, Attack, Feature, Resource, StatSheet } from '../../types/statSheet';
import { parseNotation } from '../dice/notation';
import { ABILITY_ORDER, SKILLS, abilityModifier, derivedProficiencyBonus } from '../stat-sheet/abilities';
import { addRollButtons } from '../dice/rollCode';
import { addUseButtons } from '../uses/proseUses';
import { documentLabel, open5eText, type Open5eHit } from './open5eApi';
import { itemStats, joinTags, propertyTag } from '../items/itemFields';
import { formatChallengeRating, type SrdItem } from './srdApi';
import { legendaryActionCount, legendaryResource, statBlockText, type SrdCreature } from './srdCreatures';

/**
 * Converts Open5e creatures and items (API v2) into creature stat sheets and stat sheet items, the same way as the
 * D&D 5e API ones. See docs/ui/SRD Import.md#Open5e
 */

const str = (value: unknown): string => (typeof value === 'string' ? value : '');
const num = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;
const obj = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const list = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.map(obj) : []);
const refName = (value: unknown): string => str(obj(value).name);
const capitalize = (text: string) => (text ? text[0].toUpperCase() + text.slice(1) : text);

const ABILITY_FIELDS: Record<AbilityKey, string> = {
  str: 'strength',
  dex: 'dexterity',
  con: 'constitution',
  int: 'intelligence',
  wis: 'wisdom',
  cha: 'charisma',
};

/** "Small humanoid · CR 1/4" */
export function open5eCreatureKind(doc: Record<string, unknown>, withCr = true): string {
  const kind = [refName(doc.size), refName(doc.type).toLocaleLowerCase()].filter(Boolean).join(' ');
  const cr = num(doc.challenge_rating);
  return [kind, withCr && cr !== undefined ? `CR ${formatChallengeRating(cr)}` : ''].filter(Boolean).join(' · ');
}

/** " (3/Day)", " (Recharge 5–6)", " (Recharges after a Short or Long Rest)" or "". */
function usageText(usage: Record<string, unknown>): string {
  const param = num(usage.param);
  switch (str(usage.type)) {
    case 'PER_DAY':
      return param ? ` (${param}/Day)` : '';
    case 'RECHARGE_ON_ROLL':
      return param ? ` (Recharge ${param >= 6 ? 6 : `${param}–6`})` : '';
    case 'RECHARGE_AFTER_REST':
      return ' (Recharges after a Short or Long Rest)';
    default:
      return '';
  }
}

/** The attack's dice: the "(1d6 + 2)" in the text when there is one, else the die count and type plus bonus. */
function attackDice(attack: Record<string, unknown>, desc: string): string | null {
  const fromText = /\((\d+d\d+(?:\s*[+−-]\s*\d+)?)\)/.exec(desc)?.[1]?.replace(/\s+/g, '').replace('−', '-');
  const count = num(attack.damage_die_count);
  const die = /^D(\d+)$/i.exec(str(attack.damage_die_type))?.[1];
  const bonus = num(attack.damage_bonus);
  const built = count && die ? `${count}d${die}${bonus ? (bonus > 0 ? `+${bonus}` : bonus) : ''}` : '';
  const dice = fromText || built;
  return dice && parseNotation(dice).ok ? dice : null;
}

function toAttack(action: Record<string, unknown>): Attack | null {
  const attack = list(action.attacks)[0];
  const toHit = num(attack?.to_hit_mod);
  if (!attack || toHit === undefined) return null;
  const desc = str(action.desc);
  const damage = attackDice(attack, desc);
  if (!damage) return null;
  const result: Attack = { name: str(action.name).trim(), toHit, damage };
  const type = refName(attack.damage_type).toLocaleLowerCase();
  if (type) result.damageType = type;
  const reach = num(attack.reach);
  const range = num(attack.range);
  const long = num(attack.long_range);
  const extraCount = num(attack.extra_damage_die_count);
  const extraDie = /^D(\d+)$/i.exec(str(attack.extra_damage_die_type))?.[1];
  const notes = [
    reach ? `reach ${reach} ft` : '',
    range ? `range ${range}${long ? `/${long}` : ''} ft` : '',
    extraCount && extraDie
      ? `+${extraCount}d${extraDie} ${refName(attack.extra_damage_type).toLocaleLowerCase()}`.trim()
      : '',
  ].filter(Boolean);
  if (notes.length) result.notes = notes.join(' · ');
  return result;
}

/** Whether an attack's text says more than the attack row (a condition, a save, extra damage). */
function hasMoreText(desc: string): boolean {
  const hit = desc.split(/Hit:/)[1] ?? '';
  return /\.\s*\S/.test(hit.trim()) || /,\s*(plus|and)\b/i.test(hit);
}

const ACTION_SOURCES: Record<string, string> = {
  ACTION: 'Action',
  BONUS_ACTION: 'Bonus action',
  REACTION: 'Reaction',
  LEGENDARY_ACTION: 'Legendary action',
  LAIR_ACTION: 'Lair action',
};

/** Senses, languages, damage and condition immunities, other speeds: one line each. */
function traitLines(doc: Record<string, unknown>): string[] {
  const out: string[] = [];
  const speed = obj(doc.speed);
  const unit = str(speed.unit) === 'feet' || !speed.unit ? 'ft.' : str(speed.unit);
  const others = Object.entries(speed)
    .filter(([k, v]) => k !== 'walk' && k !== 'unit' && (typeof v === 'number' ? v > 0 : v === true))
    .map(([k, v]) => (v === true ? k : `${k} ${v} ${unit}`));
  if (others.length) out.push(`Speed: ${others.join(', ')}`);
  const senses = (['blindsight', 'darkvision', 'tremorsense', 'truesight'] as const)
    .map((s) => [s, num(doc[`${s}_range`])] as const)
    .filter(([, range]) => range)
    .map(([s, range]) => `${capitalize(s)} ${range} ft.`);
  const passive = num(doc.passive_perception);
  if (passive !== undefined) senses.push(`Passive perception ${passive}`);
  if (senses.length) out.push(`Senses: ${senses.join(', ')}`);
  const defenses = obj(doc.resistances_and_immunities);
  const lines: [string, string][] = [
    ['Vulnerabilities', 'damage_vulnerabilities_display'],
    ['Resistances', 'damage_resistances_display'],
    ['Immunities', 'damage_immunities_display'],
    ['Condition immunities', 'condition_immunities_display'],
  ];
  for (const [label, key] of lines) {
    const text = str(defenses[key]).trim();
    if (text) out.push(`${label}: ${text}`);
  }
  const languages = str(obj(doc.languages).as_string).trim();
  if (languages) out.push(`Languages: ${languages}`);
  return out;
}

/** An Open5e creature as a creature stat sheet. */
export function open5eCreatureSheet(hit: Open5eHit): StatSheet {
  const doc = hit.doc;
  const label = documentLabel(hit.document);
  const scores = obj(doc.ability_scores);
  const abilities = Object.fromEntries(
    ABILITY_ORDER.map((k) => [k, num(scores[ABILITY_FIELDS[k]]) ?? 10]),
  ) as StatSheet['abilities'];
  const hp = num(doc.hit_points) ?? 1;
  const cr = num(doc.challenge_rating);
  const sheet: StatSheet = {
    type: 'statSheet',
    version: 1,
    kind: 'creature',
    name: hit.name,
    race: open5eCreatureKind(doc, false) || undefined,
    xp: num(doc.experience_points) ?? 0,
    armorClass: num(doc.armor_class) ?? 10,
    speed: num(obj(doc.speed).walk) ?? 0,
    hitPoints: { current: hp, max: hp, temp: 0 },
    abilities,
    savingThrowProficiencies: [],
    skills: {},
    proficiencies: traitLines(doc),
    features: [],
    attacks: [],
    statusEffects: [],
    concentration: null,
  };
  if (cr !== undefined) sheet.challengeRating = formatChallengeRating(cr);
  const hitDice = str(doc.hit_dice).replace(/\s+/g, '');
  if (hitDice) sheet.hitDice = hitDice;
  const bonus = num(doc.proficiency_bonus);
  if (bonus !== undefined) sheet.proficiencyBonus = bonus;

  // Saves and skills: proficient, expertise or a manual value, like SRD creatures.
  const proficiency = bonus ?? derivedProficiencyBonus(sheet) ?? 2;
  for (const key of ABILITY_ORDER)
    if (num(obj(doc.saving_throws)[ABILITY_FIELDS[key]]) !== undefined) sheet.savingThrowProficiencies.push(key);
  for (const [slug, value] of Object.entries(obj(doc.skill_bonuses))) {
    const skill = SKILLS.find((s) => s.name.toLocaleLowerCase().replace(/\s+/g, '_') === slug);
    if (!skill || typeof value !== 'number') continue;
    const modifier = abilityModifier(abilities[skill.ability]);
    if (value === modifier + proficiency) sheet.skills[skill.id] = 1;
    else if (value === modifier + 2 * proficiency) sheet.skills[skill.id] = 2;
    else (sheet.skillOverrides ??= {})[skill.id] = value - modifier;
  }

  const resources: Resource[] = [];
  /** The resource a "(3/Day)" name makes, which the prose's usage limit then spends. */
  const perDayName = (name: string) => (/\((\d+)\/Day\)/i.test(name) ? name.replace(/\s*\(.*$/, '') : undefined);
  const perDay = (name: string) => {
    const times = Number(/\((\d+)\/Day\)/i.exec(name)?.[1] ?? 0);
    if (times) resources.push({ name: name.replace(/\s*\(.*$/, ''), max: times, used: 0, recharge: 'long' });
  };
  for (const trait of list(doc.traits)) {
    const name = str(trait.name).trim();
    if (!name) continue;
    sheet.features.push({
      name,
      description: addUseButtons(addRollButtons(open5eText(trait.desc)), perDayName(name)),
      source: `Trait · ${label}`,
    });
    perDay(name);
  }
  const actions = [...list(doc.actions)].sort(
    (a, b) => (num(a.order_in_statblock) ?? 0) - (num(b.order_in_statblock) ?? 0),
  );
  for (const type of Object.keys(ACTION_SOURCES))
    for (const action of actions.filter((a) => str(a.action_type) === type)) {
      const name = str(action.name).trim();
      if (!name) continue;
      const attack = type === 'ACTION' ? toAttack(action) : null;
      if (attack) sheet.attacks.push(attack);
      if (attack && !hasMoreText(str(action.desc))) continue;
      const cost = num(action.legendary_action_cost);
      const full = `${name}${usageText(obj(action.usage_limits))}${cost && cost > 1 ? ` (Costs ${cost} Actions)` : ''}`;
      const feature: Feature = {
        name: full,
        description: addUseButtons(addRollButtons(open5eText(action.desc)), perDayName(full)),
        source: `${ACTION_SOURCES[type]} · ${label}`,
      };
      sheet.features.push(feature);
      perDay(full);
    }
  if (actions.some((a) => str(a.action_type) === 'LEGENDARY_ACTION'))
    resources.push(
      legendaryResource(legendaryActionCount(str(doc.legendary_desc), ...list(doc.traits).map((t) => str(t.desc)))),
    );
  if (resources.length) sheet.resources = resources;

  const alignment = str(doc.alignment);
  sheet.notes = [alignment && `Alignment: ${alignment}`, `Imported from Open5e: ${label}.`].filter(Boolean).join('\n');
  return sheet;
}

/** An Open5e creature for the search panel: the sheet and its stat block. */
export function open5eCreature(hit: Open5eHit): SrdCreature {
  const sheet = open5eCreatureSheet(hit);
  const kind = [open5eCreatureKind(hit.doc, false), str(hit.doc.alignment)].filter(Boolean).join(', ');
  return { sheet, description: statBlockText(sheet, kind) };
}

/** The cost ("10 gp") and weight ("2 lb.") of an item. */
function costAndWeight(doc: Record<string, unknown>): { cost: string; weight: string } {
  const cost = Number(str(doc.cost));
  const weight = Number(str(doc.weight));
  return {
    cost: cost > 0 ? `${Number(cost.toFixed(2))} gp` : '',
    weight: weight > 0 ? `${Number(weight.toFixed(3))} ${str(doc.weight_unit) || 'lb'}.` : '',
  };
}

/** "10 gp · 2 lb." */
function price(doc: Record<string, unknown>): string {
  const { cost, weight } = costAndWeight(doc);
  return [cost, weight].filter(Boolean).join(' · ');
}

/** A weapon's damage ("1d6 piercing") and its properties ("Finesse · Thrown (range 20/60)"). */
function weaponStats(weapon: Record<string, unknown>): { damage: string; rest: string; properties: string[] } {
  const damage = `${str(weapon.damage_dice)} ${refName(weapon.damage_type).toLocaleLowerCase()}`.trim();
  const properties = list(weapon.properties).map((p) => {
    const name = refName(p.property);
    const detail = str(p.detail);
    if (str(obj(p.property).type).toLowerCase() === 'mastery') return `Mastery: ${name}`;
    return detail ? `${name} (${detail})` : name;
  });
  return { damage, rest: properties.filter(Boolean).join(' · '), properties: properties.filter(Boolean) };
}

/** Armor: its armor class ("11 + Dex (max 2)", "+2" for shields) and the rest ("Str 15 · Stealth disadvantage"). */
function armorStats(armor: Record<string, unknown>): { armorClass: string; rest: string } {
  const base = num(armor.ac_base);
  const shield = /shield/i.test(str(armor.category));
  const armorClass = shield
    ? base !== undefined
      ? `+${base}`
      : ''
    : str(armor.ac_display)
      ? str(armor.ac_display)
      : base !== undefined
        ? `${base}${armor.ac_add_dexmod ? ` + Dex${num(armor.ac_cap_dexmod) ? ` (max ${armor.ac_cap_dexmod})` : ''}` : ''}`
        : '';
  const strength = num(armor.strength_score_required);
  const rest = [
    strength ? `Str ${strength}` : '',
    armor.grants_stealth_disadvantage === true ? 'Stealth disadvantage' : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return { armorClass, rest };
}

/** Whether an Open5e item is magic (it has a rarity). */
export const isMagicItem = (doc: Record<string, unknown>) => !!refName(doc.rarity);

/** "Martial weapon", "Heavy armor", "Wondrous Item, legendary (requires attunement)". */
export function open5eItemKind(doc: Record<string, unknown>): string {
  if (isMagicItem(doc)) {
    const attunement =
      doc.requires_attunement === true
        ? ` (requires attunement${str(doc.attunement_detail) ? ` ${str(doc.attunement_detail)}` : ''})`
        : '';
    return `${[refName(doc.category), refName(doc.rarity).toLocaleLowerCase()].filter(Boolean).join(', ')}${attunement}`;
  }
  const weapon = obj(doc.weapon);
  if (Object.keys(weapon).length)
    return `${weapon.is_martial === true ? 'Martial' : weapon.is_simple === true ? 'Simple' : ''} weapon`.trim();
  const armor = obj(doc.armor);
  if (Object.keys(armor).length) {
    const category = str(armor.category);
    return /shield/i.test(category) ? 'Shield' : `${capitalize(category)} armor`.trim();
  }
  return refName(doc.category);
}

/** The line under a result: kind and price for equipment, kind and rarity for magic items. */
export function describeOpen5eItem(doc: Record<string, unknown>): string {
  return isMagicItem(doc) ? open5eItemKind(doc) : [open5eItemKind(doc), price(doc)].filter(Boolean).join(' · ');
}

/** An Open5e item or magic item as a stat sheet item; damage, armor class, cost, ... are fields, the notes hold the rest. */
export function open5eItem(hit: Open5eHit): SrdItem {
  const doc = hit.doc;
  const weapon = obj(doc.weapon);
  const armor = obj(doc.armor);
  const w = Object.keys(weapon).length ? weaponStats(weapon) : null;
  const ar = Object.keys(armor).length ? armorStats(armor) : null;
  const armorText = ar?.armorClass
    ? ar.armorClass.startsWith('+')
      ? `${ar.armorClass} AC`
      : `AC ${ar.armorClass}`
    : '';
  const stats = w
    ? [w.damage, w.rest].filter(Boolean).join(' · ')
    : ar
      ? [armorText, ar.rest].filter(Boolean).join(' · ')
      : '';
  const rest = w ? w.rest : ar ? ar.rest : '';
  const magic = isMagicItem(doc);
  const notes = magic ? [open5eItemKind(doc), rest].filter(Boolean).join(' · ') : rest;
  const description = [describeOpen5eItem(doc), stats, open5eText(doc.desc), documentLabel(hit.document)]
    .filter(Boolean)
    .join('\n');
  const item: SrdItem = { name: hit.name, quantity: 1, description };
  if (notes) item.notes = notes;
  // The prose of the entry goes after the notes when the item is picked (see `pickedItem`).
  const text = addUseButtons(addRollButtons(open5eText(doc.desc)));
  if (text) item.text = text;
  const { cost, weight } = costAndWeight(doc);
  const longRange = num(weapon.long_range);
  const range = num(weapon.range) && longRange ? `${num(weapon.range)}/${longRange}` : '';
  const kind = magic ? '' : open5eItemKind(doc).toLocaleLowerCase();
  Object.assign(
    item,
    itemStats({
      damage: w?.damage,
      armorClass: ar?.armorClass,
      range,
      cost,
      weight,
      rarity: magic ? refName(doc.rarity).toLocaleLowerCase() : undefined,
      tags: joinTags(kind ? [kind] : [], w?.properties.map(propertyTag)),
    }),
  );
  return item;
}
