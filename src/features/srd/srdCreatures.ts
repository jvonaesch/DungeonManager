import type {
  AbilityKey,
  Attack,
  Feature,
  Resource,
  Spell,
  Spellcasting,
  SpellSlot,
  StatSheet,
} from '../../types/statSheet';
import { addUseButtons } from '../uses/proseUses';
import { parseNotation } from '../dice/notation';
import { ABILITY_ORDER, SKILLS, abilityModifier } from '../stat-sheet/abilities';
import {
  cleanText,
  creatureKind,
  formatChallengeRating,
  getDetail,
  srdLabel,
  toSpell,
  type SrdDoc,
  type SrdEdition,
} from './srdApi';

/**
 * Converts creatures ("monsters") of the D&D 5e SRD API into creature stat sheets.
 * See docs/ui/SRD Import.md#Creatures
 */

/** An SRD creature as a stat sheet, with a plain text stat block for the search panel. */
export interface SrdCreature {
  sheet: StatSheet;
  description: string;
}

const str = (value: unknown): string => (typeof value === 'string' ? value : '');
const num = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;
const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
const refName = (value: unknown): string => str((value as { name?: unknown } | undefined)?.name);

const ABILITY_FIELDS: Record<AbilityKey, string> = {
  str: 'strength',
  dex: 'dexterity',
  con: 'constitution',
  int: 'intelligence',
  wis: 'wisdom',
  cha: 'charisma',
};

interface Usage {
  type?: string;
  times?: number;
  dice?: string;
  min_value?: number;
  rest_types?: string[];
}

interface Action {
  name?: string;
  desc?: string;
  attack_bonus?: number;
  damage?: unknown[];
  usage?: Usage;
  spellcasting?: SrdSpellcasting;
}

interface SrdSpellcasting {
  ability?: { index?: string };
  dc?: number;
  slots?: Record<string, number>;
  spells?: { name?: string; level?: number; url?: string; usage?: Usage; notes?: string }[];
}

/** "30 ft." → 30 */
const feet = (value: unknown): number | undefined => {
  const match = /(\d+)/.exec(str(value));
  return match ? Number(match[1]) : undefined;
};

/** " (3/Day)", " (Recharge 5–6)", " (Recharges after a Short or Long Rest)" or "". */
export function usageText(usage: Usage | undefined): string {
  if (!usage?.type) return '';
  if (usage.type === 'per day' && usage.times) return ` (${usage.times}/Day)`;
  if (usage.type === 'recharge on roll' && usage.min_value) {
    const max = Number(/d(\d+)/.exec(usage.dice ?? '')?.[1] ?? 6);
    return ` (Recharge ${usage.min_value >= max ? max : `${usage.min_value}–${max}`})`;
  }
  if (usage.type === 'recharge after rest') {
    const rests = (usage.rest_types ?? []).map((r) => r.charAt(0).toUpperCase() + r.slice(1));
    return rests.length ? ` (Recharges after a ${rests.join(' or ')} Rest)` : '';
  }
  return '';
}

/** Dice of one damage entry, if plain notation ("1d6+2"). 2014 answers can offer a choice (`from`): skipped. */
function damageDice(entry: unknown): { dice: string; type: string } | null {
  const d = entry as { damage_dice?: string; damage_type?: { name?: string } };
  const dice = str(d?.damage_dice).replace(/\s+/g, '');
  if (!dice || !parseNotation(dice).ok) return null;
  return { dice, type: str(d.damage_type?.name).toLocaleLowerCase() };
}

/** An action with an attack roll and dice becomes an attack; extra damage goes to the notes. */
function toAttack(action: Action): Attack | null {
  if (typeof action.attack_bonus !== 'number') return null;
  const damages = list(action.damage)
    .map(damageDice)
    .filter((d): d is { dice: string; type: string } => d !== null);
  if (!damages.length) return null;
  const [first, ...extra] = damages;
  const attack: Attack = { name: str(action.name).trim(), toHit: action.attack_bonus, damage: first.dice };
  if (first.type) attack.damageType = first.type;
  const reach = /(reach [^,.]+|range [^,.]+)/i.exec(str(action.desc))?.[1];
  const notes = [reach, ...extra.map((d) => `+${d.dice} ${d.type}`.trim())].filter(Boolean);
  if (notes.length) attack.notes = notes.join(' · ');
  return attack;
}

/** Whether an attack's text says more than the attack roll and its damage (a condition, a save, extra damage). */
export function hasMoreText(action: Action): boolean {
  const hit = str(action.desc).split(/Hit:/)[1] ?? '';
  return /\.\s*\S/.test(hit.trim()) || /,\s*(plus|and)\b/i.test(hit);
}

function feature(action: Action, source: string): Feature {
  const perDay = action.usage?.type === 'per day' && action.usage.times ? str(action.name) : undefined;
  return {
    name: `${str(action.name).trim()}${usageText(action.usage)}`,
    description: addUseButtons(cleanText(action.desc), perDay),
    source,
  };
}

/** Skill and saving throw bonuses as the sheet stores them: proficient, expertise or a manual value. */
function proficiencies(doc: SrdDoc, sheet: StatSheet) {
  const bonus = sheet.proficiencyBonus ?? 2;
  for (const p of list<{ value?: number; proficiency?: { index?: string } }>(doc.proficiencies)) {
    const index = p.proficiency?.index ?? '';
    const value = num(p.value);
    if (value === undefined) continue;
    const save = /^saving-throw-(\w+)$/.exec(index)?.[1] as AbilityKey | undefined;
    if (save && ABILITY_ORDER.includes(save)) {
      sheet.savingThrowProficiencies.push(save);
      continue;
    }
    const skillSlug = /^skill-(.+)$/.exec(index)?.[1];
    const skill = SKILLS.find((s) => s.name.toLocaleLowerCase().replace(/\s+/g, '-') === skillSlug);
    if (!skill) continue;
    const modifier = abilityModifier(sheet.abilities[skill.ability]);
    if (value === modifier + bonus) sheet.skills[skill.id] = 1;
    else if (value === modifier + 2 * bonus) sheet.skills[skill.id] = 2;
    else (sheet.skillOverrides ??= {})[skill.id] = value - modifier;
  }
}

/** Senses, languages, damage and condition immunities, other speeds: one line each. */
function traits(doc: SrdDoc): string[] {
  const out: string[] = [];
  const speed = (doc.speed ?? {}) as Record<string, unknown>;
  const others = Object.entries(speed)
    .filter(([k]) => k !== 'walk')
    .map(([k, v]) => (typeof v === 'boolean' ? (v ? k : '') : `${k} ${str(v)}`))
    .filter(Boolean);
  if (others.length) out.push(`Speed: ${others.join(', ')}`);
  const senses = Object.entries((doc.senses ?? {}) as Record<string, unknown>)
    .map(([k, v]) => `${k.replace(/_/g, ' ')} ${String(v)}`)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1));
  if (senses.length) out.push(`Senses: ${senses.join(', ')}`);
  const lists: [string, unknown][] = [
    ['Vulnerabilities', doc.damage_vulnerabilities],
    ['Resistances', doc.damage_resistances],
    ['Immunities', doc.damage_immunities],
  ];
  for (const [label, value] of lists) {
    const items = list<unknown>(value).map(str).filter(Boolean);
    if (items.length) out.push(`${label}: ${items.join('; ')}`);
  }
  const conditions = list<unknown>(doc.condition_immunities).map(refName).filter(Boolean);
  if (conditions.length) out.push(`Condition immunities: ${conditions.join(', ')}`);
  const languages = str(doc.languages);
  if (languages) out.push(`Languages: ${languages}`);
  return out;
}

/** The spell list, slots and per-day spells (as resources) of the first spellcasting trait or action. */
function spellcasting(
  edition: SrdEdition,
  actions: Action[],
  spellDocs: Record<string, SrdDoc>,
): { spellcasting?: Spellcasting; resources: Resource[] } {
  const caster = actions.find((a) => a.spellcasting)?.spellcasting;
  const ability = caster?.ability?.index as AbilityKey | undefined;
  if (!caster || !ability || !ABILITY_ORDER.includes(ability)) return { resources: [] };
  const slots: SpellSlot[] = Object.entries(caster.slots ?? {})
    .map(([level, max]) => ({ level: Number(level), max, used: 0 }))
    .filter((s) => s.level >= 1 && s.level <= 9 && s.max > 0);
  const resources: Resource[] = [];
  const spells: Spell[] = list<NonNullable<SrdSpellcasting['spells']>[number]>(caster.spells)
    .filter((s) => s.name)
    .map((s) => {
      const level = Math.min(9, Math.max(0, num(s.level) ?? 0));
      const usage =
        s.usage?.type === 'at will'
          ? 'At will'
          : s.usage?.type === 'per day' && s.usage.times
            ? `${s.usage.times}/Day`
            : '';
      if (s.usage?.type === 'per day' && s.usage.times)
        resources.push({ name: str(s.name), max: s.usage.times, used: 0, recharge: 'long' });
      const own = [usage, str(s.notes)].filter(Boolean).join(' · ');
      // The spell's own text comes from the SRD (fetched with the creature, see withSpellDocs); without it only the usage shows.
      const doc = s.url ? spellDocs[s.url] : undefined;
      if (doc) {
        const { source: _source, ...full } = toSpell(edition, doc);
        void _source;
        const description = [own, full.description].filter(Boolean).join('\n\n');
        return { ...full, ...(description ? { description } : {}), level: full.level ?? level } as Spell;
      }
      const spell: Spell = { name: str(s.name), level };
      if (own) spell.description = own;
      return spell;
    });
  return { spellcasting: { ability, slots, spells }, resources };
}

const COUNT_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };

/**
 * How many legendary actions a creature can take per round: read from its text ("can take 3 legendary actions",
 * also written out: "three"). Absent from the structured API data; null when no text says it.
 */
export function legendaryActionCount(...texts: string[]): number | null {
  for (const text of texts) {
    const match = /\b(\d+|one|two|three|four|five|six)\s+legendary actions\b/i.exec(text);
    if (match) return Number(match[1]) || COUNT_WORDS[match[1].toLowerCase()] || null;
  }
  return null;
}

/** Legendary actions come back at the start of the creature's turn in an initiative (the usual count of 3 when the text names none). */
export function legendaryResource(count: number | null): Resource {
  return { name: 'Legendary actions', max: count ?? 3, used: 0, recharge: 'turn' };
}

/** The key under which `withSpellDocs` keeps the fetched spell answers in a creature's doc. */
const SPELL_DOCS = '__spellDocs';

/**
 * A creature's doc with the answers for its spells attached (one request per spell, cached by `srdGet`), so
 * `toCreatureSheet` can give each spell its text. Spells that cannot be fetched keep only their usage line.
 */
export async function withSpellDocs(doc: SrdDoc, fetchFn?: Parameters<typeof getDetail>[1]): Promise<SrdDoc> {
  const casters = [
    ...list<Action>(doc.special_abilities),
    ...list<Action>(doc.actions),
    ...list<Action>(doc.reactions),
  ];
  const urls = [
    ...new Set(
      casters.flatMap((a) => list<{ url?: string }>(a.spellcasting?.spells).flatMap((s) => (s.url ? [s.url] : []))),
    ),
  ];
  if (!urls.length) return doc;
  const results = await Promise.allSettled(urls.map((url) => getDetail({ index: url, name: url, url }, fetchFn)));
  const found: Record<string, SrdDoc> = {};
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') found[urls[i]] = r.value;
  });
  return { ...doc, [SPELL_DOCS]: found };
}

/** Converts an SRD creature into a creature stat sheet (2014 and 2024 answers). */
export function toCreatureSheet(edition: SrdEdition, doc: SrdDoc): StatSheet {
  const spellDocs = (doc[SPELL_DOCS] as Record<string, SrdDoc> | undefined) ?? {};
  const srd = srdLabel(edition);
  const abilities = Object.fromEntries(
    ABILITY_ORDER.map((k) => [k, num(doc[ABILITY_FIELDS[k]]) ?? 10]),
  ) as StatSheet['abilities'];
  const hp = num(doc.hit_points) ?? 1;
  const cr = num(doc.challenge_rating);
  const sheet: StatSheet = {
    type: 'statSheet',
    version: 1,
    kind: 'creature',
    name: doc.name.trim(),
    race: creatureKind({ ...doc, challenge_rating: undefined }) || undefined,
    xp: num(doc.xp) ?? 0,
    armorClass: num(list<{ value?: number }>(doc.armor_class)[0]?.value) ?? 10,
    speed: feet((doc.speed as { walk?: unknown } | undefined)?.walk) ?? 0,
    hitPoints: { current: hp, max: hp, temp: 0 },
    abilities,
    savingThrowProficiencies: [],
    skills: {},
    proficiencies: traits(doc),
    features: [],
    attacks: [],
    statusEffects: [],
    concentration: null,
  };
  if (cr !== undefined) sheet.challengeRating = formatChallengeRating(cr);
  const hitDice = str(doc.hit_points_roll) || str(doc.hit_dice);
  if (hitDice) sheet.hitDice = hitDice;
  const bonus = num(doc.proficiency_bonus);
  if (bonus !== undefined) sheet.proficiencyBonus = bonus;
  proficiencies(doc, sheet);

  const traitsList = list<Action>(doc.special_abilities);
  const actions = list<Action>(doc.actions);
  const groups: [Action[], string][] = [
    [traitsList, `Trait · ${srd}`],
    [actions, `Action · ${srd}`],
    [list<Action>(doc.bonus_actions), `Bonus action · ${srd}`],
    [list<Action>(doc.reactions), `Reaction · ${srd}`],
    [list<Action>(doc.legendary_actions), `Legendary action · ${srd}`],
  ];
  for (const [entries, source] of groups)
    for (const action of entries) {
      const attack = source.startsWith('Action') ? toAttack(action) : null;
      if (attack) sheet.attacks.push(attack);
      // Attacks keep their full text as a feature when it says more than the attack row can.
      if (action.name && (!attack || hasMoreText(action))) sheet.features.push(feature(action, source));
    }

  const casting = spellcasting(edition, [...traitsList, ...actions, ...list<Action>(doc.reactions)], spellDocs);
  if (casting.spellcasting) sheet.spellcasting = casting.spellcasting;
  const resources: Resource[] = [...traitsList, ...actions, ...list<Action>(doc.bonus_actions)]
    .filter((a) => a.name && a.usage?.type === 'per day' && a.usage.times)
    .map((a) => ({ name: str(a.name), max: a.usage?.times ?? 1, used: 0, recharge: 'long' as const }));
  resources.push(...casting.resources);
  const legendary = list<Action>(doc.legendary_actions);
  if (legendary.length) {
    const count = legendaryActionCount(
      str(doc.legendary_desc),
      ...legendary.map((a) => str(a.desc)),
      ...traitsList.map((a) => str(a.desc)),
    );
    resources.push(legendaryResource(count));
  }
  if (resources.length) sheet.resources = resources;

  const alignment = str(doc.alignment);
  sheet.notes = [alignment && `Alignment: ${alignment}`, `Imported from the ${srd} (CC BY 4.0).`]
    .filter(Boolean)
    .join('\n');
  return sheet;
}

const signed = (n: number) => (n >= 0 ? `+${n}` : String(n));

/** Plain text stat block of a creature sheet, under a line saying what it is ("Small humanoid, neutral evil"). */
export function statBlockText(sheet: StatSheet, kindLine: string): string {
  const abilities = ABILITY_ORDER.map(
    (k) => `${k.toUpperCase()} ${sheet.abilities[k]} (${signed(abilityModifier(sheet.abilities[k]))})`,
  ).join(' · ');
  const lines = [
    kindLine,
    `AC ${sheet.armorClass} · HP ${sheet.hitPoints.max}${sheet.hitDice ? ` (${sheet.hitDice})` : ''} · Speed ${sheet.speed} ft.`,
    abilities,
    ...sheet.proficiencies,
    ...sheet.attacks.map((a) =>
      `${a.name}: ${a.toHit === undefined ? '' : `${signed(a.toHit)} to hit, `}${a.damage} ${a.damageType ?? ''}`.trim(),
    ),
    ...sheet.features.map((f) => `${f.name}. ${f.description}`),
  ];
  return lines.filter(Boolean).join('\n');
}

/** Plain text stat block shown when a result is opened. */
export function creatureText(edition: SrdEdition, doc: SrdDoc): string {
  return statBlockText(
    toCreatureSheet(edition, doc),
    [creatureKind(doc), str(doc.alignment)].filter(Boolean).join(', '),
  );
}

/** An SRD creature for the search panel. */
export function toCreature(edition: SrdEdition, doc: SrdDoc): SrdCreature {
  return { sheet: toCreatureSheet(edition, doc), description: creatureText(edition, doc) };
}
