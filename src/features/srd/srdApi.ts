import type { EquipmentItem, Feature, PackContent } from '../../types/statSheet';
import { itemStats, joinTags, propertyTag, rarityInText, type ItemStats } from '../items/itemFields';
import { addRollButtons } from '../dice/rollCode';
import { addUseButtons } from '../uses/proseUses';
import { parseNotation } from '../dice/notation';
import { SPELL_DETAIL_KEYS, type LibrarySpell, type SpellDetailKey } from '../library/spellLibrary';

/**
 * Client for the D&D 5e SRD API (https://www.dnd5eapi.co, open source, CORS enabled) and the conversion of
 * its answers into library entries. 2014 = SRD 5.1, 2024 = SRD 5.2; both CC BY 4.0. See docs/ui/SRD Import.md
 */
export const SRD_API = 'https://www.dnd5eapi.co';

export type SrdEdition = '2014' | '2024';
export type SrdCategory =
  'feats' | 'class-features' | 'invocations' | 'backgrounds' | 'spells' | 'equipment' | 'magic-items' | 'monsters';
/** What a search looks for; each group has its own categories ('all' covers the categories of the group). */
export type SrdGroup = 'features' | 'spells' | 'equipment' | 'monsters';
/** What the search filters offer: one edition or category, or all of them (the default). */
export type SrdEditionChoice = SrdEdition | 'all';
export type SrdCategoryChoice = SrdCategory | 'all';

export const SRD_EDITIONS: { value: SrdEdition; label: string }[] = [
  { value: '2014', label: '2014 rules (SRD 5.1)' },
  { value: '2024', label: '2024 rules (SRD 5.2)' },
];
export const EDITION_CHOICES: { value: SrdEditionChoice; label: string }[] = [
  { value: 'all', label: 'All rules editions' },
  ...SRD_EDITIONS,
];

export const FEATURE_CATEGORIES: { value: SrdCategory; label: string }[] = [
  { value: 'feats', label: 'Feats' },
  { value: 'class-features', label: 'Class features' },
  { value: 'invocations', label: 'Eldritch invocations' },
  { value: 'backgrounds', label: 'Backgrounds' },
];

export const FEATURE_CATEGORY_CHOICES: { value: SrdCategoryChoice; label: string }[] = [
  { value: 'all', label: 'All categories' },
  ...FEATURE_CATEGORIES,
];

export const EQUIPMENT_CATEGORIES: { value: SrdCategory; label: string }[] = [
  { value: 'equipment', label: 'Equipment' },
  { value: 'magic-items', label: 'Magic items' },
];

export const EQUIPMENT_CATEGORY_CHOICES: { value: SrdCategoryChoice; label: string }[] = [
  { value: 'all', label: 'All categories' },
  ...EQUIPMENT_CATEGORIES,
];

const GROUP_CATEGORIES: Record<SrdGroup, { value: SrdCategory; label: string }[]> = {
  features: FEATURE_CATEGORIES,
  spells: [{ value: 'spells', label: 'Spells' }],
  equipment: EQUIPMENT_CATEGORIES,
  monsters: [{ value: 'monsters', label: 'Creatures' }],
};

/** The categories of a group, e.g. equipment and magic items for equipment. */
export const groupCategories = (group: SrdGroup): SrdCategory[] => GROUP_CATEGORIES[group].map((c) => c.value);

/** Label of a category, e.g. "Magic items". */
export const categoryLabel = (category: SrdCategory): string =>
  Object.values(GROUP_CATEGORIES)
    .flat()
    .find((c) => c.value === category)?.label ?? '';

/** Where each SRD is published (for the CC BY 4.0 attribution). */
export const SRD_SOURCES: Record<SrdEdition, string> = {
  '2014': 'https://dnd.wizards.com/resources/systems-reference-document',
  '2024': 'https://www.dndbeyond.com/srd',
};
export const CC_BY_URL = 'https://creativecommons.org/licenses/by/4.0/legalcode';

export const srdLabel = (edition: SrdEdition) => (edition === '2014' ? 'SRD 5.1' : 'SRD 5.2');

/** A list entry of the API: `{ index, name, url }`. */
export interface SrdRef {
  index: string;
  name: string;
  url: string;
}

/** A detail answer of the API; only the fields used here are typed, everything else is unknown. */
export type SrdDoc = Record<string, unknown> & SrdRef;

const INVOCATION_PREFIX = 'eldritch-invocation-';

/**
 * Why a category cannot be searched in an edition, or null. The 2024 data of the API has the warlock's
 * Eldritch Invocations feature, but not the invocation options yet.
 */
export function unavailableReason(edition: SrdEdition, category: SrdCategory): string | null {
  if (edition === '2024' && category === 'invocations')
    return 'The API has no 2024 eldritch invocations yet. Switch to the 2014 rules, or add them by hand.';
  return null;
}

function endpoint(category: SrdCategory): string {
  return category === 'class-features' || category === 'invocations' ? 'features' : category;
}

/** Keeps the list entries of a category (invocations and class features share the `features` endpoint). */
export function filterCategory(category: SrdCategory, refs: readonly SrdRef[]): SrdRef[] {
  if (category === 'invocations') return refs.filter((r) => r.index.startsWith(INVOCATION_PREFIX));
  if (category === 'class-features') return refs.filter((r) => !r.index.startsWith(INVOCATION_PREFIX));
  return [...refs];
}

/** Name as shown in the app: "Eldritch Invocation: Agonizing Blast" becomes "Agonizing Blast". */
export function displayName(name: string): string {
  return name.replace(/^Eldritch Invocation:\s*/i, '').trim();
}

/** List entries whose name contains every word of the query, sorted by name. */
export function searchRefs<T extends SrdRef>(refs: readonly T[], query: string): T[] {
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return refs
    .filter((r) => {
      const name = displayName(r.name).toLocaleLowerCase();
      return words.every((w) => name.includes(w));
    })
    .sort((a, b) => displayName(a.name).localeCompare(displayName(b.name), undefined, { sensitivity: 'base' }));
}

type Fetch = (url: string) => Promise<Response>;

/** Answers are cached for the session: SRD data does not change while the app is open. */
const cache = new Map<string, Promise<unknown>>();

/** Fetches an API path such as `/api/2014/feats`. Failed requests are not cached, so they can be retried. */
export function srdGet<T>(path: string, fetchFn: Fetch = (url) => fetch(url)): Promise<T> {
  const cached = cache.get(path);
  if (cached) return cached as Promise<T>;
  const request = fetchFn(`${SRD_API}${path}`).then(async (res) => {
    if (!res.ok) throw new Error(`The SRD API answered ${res.status}.`);
    return (await res.json()) as T;
  });
  request.catch(() => cache.delete(path));
  cache.set(path, request);
  return request;
}

export function clearSrdCache(): void {
  cache.clear();
}

/** All list entries of a category in an edition. */
export async function listCategory(edition: SrdEdition, category: SrdCategory, fetchFn?: Fetch): Promise<SrdRef[]> {
  const list = await srdGet<{ results: SrdRef[] }>(`/api/${edition}/${endpoint(category)}`, fetchFn);
  return filterCategory(category, list.results ?? []);
}

/** A list entry with the edition and category it was found in (searches can span several). */
export interface SrdHit extends SrdRef {
  edition: SrdEdition;
  category: SrdCategory;
}

/**
 * The edition and category pairs a search covers. `category` 'all' means all categories of the group (feature
 * categories by default; spells are searched on their own). Pairs the API has no data for (2024 invocations)
 * are left out.
 */
export function searchScope(
  edition: SrdEditionChoice,
  category: SrdCategoryChoice,
  group: SrdGroup = 'features',
): [SrdEdition, SrdCategory][] {
  const editions = edition === 'all' ? SRD_EDITIONS.map((e) => e.value) : [edition];
  const categories = category === 'all' ? GROUP_CATEGORIES[group].map((c) => c.value) : [category];
  return editions.flatMap((e) =>
    categories.filter((c) => !unavailableReason(e, c)).map((c): [SrdEdition, SrdCategory] => [e, c]),
  );
}

/** All list entries of the chosen editions and categories, each tagged with where it came from. */
export async function listHits(
  edition: SrdEditionChoice,
  category: SrdCategoryChoice,
  fetchFn?: Fetch,
  group: SrdGroup = 'features',
): Promise<SrdHit[]> {
  const lists = await Promise.all(
    searchScope(edition, category, group).map(async ([e, c]) =>
      (await listCategory(e, c, fetchFn)).map((ref): SrdHit => ({ ...ref, edition: e, category: c })),
    ),
  );
  return lists.flat();
}

/** The details of one entry (`ref.url` is a path such as `/api/2014/feats/grappler`). */
export function getDetail(ref: SrdRef, fetchFn?: Fetch): Promise<SrdDoc> {
  return srdGet<SrdDoc>(ref.url, fetchFn);
}

// ── Converting answers ────────────────────────────────────────────────────────────────────────────────

const ABILITIES: Record<string, string> = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
};

const SMALL_WORDS = new Set(['of', 'the', 'a', 'an', 'and', 'or', 'to', 'in', 'on']);

/** "pact-of-the-tome" → "Pact of the Tome" (for prerequisites that only link another entry). */
function humanize(slug: string): string {
  return slug
    .split('-')
    .map((w, i) => (i > 0 && SMALL_WORDS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

const lastSegment = (url: unknown) => (typeof url === 'string' ? (url.split('/').pop() ?? '') : '');

function ordinal(n: number): string {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${suffix}`;
}

const str = (value: unknown): string => (typeof value === 'string' ? value : '');
const refName = (value: unknown): string => str((value as { name?: unknown } | undefined)?.name);

/**
 * Plain text of a description: 2014 answers have a list of paragraphs (`desc`), 2024 answers a string with
 * indented lines and **bold** run-in headings (`description`).
 */
export function cleanText(value: unknown): string {
  const lines = Array.isArray(value) ? value.map(str) : str(value).split('\n');
  return lines
    .map((line) => line.trim().replace(/\*\*(.+?)\*\*/g, '$1'))
    .filter(Boolean)
    .join('\n');
}

const docText = (doc: SrdDoc) => cleanText(doc.desc ?? doc.description);

function featPrerequisites(edition: SrdEdition, doc: SrdDoc): string[] {
  const out: string[] = [];
  if (edition === '2014') {
    for (const p of (doc.prerequisites as { ability_score?: { index?: string }; minimum_score?: number }[]) ?? []) {
      const ability = ABILITIES[p.ability_score?.index ?? ''];
      if (ability && p.minimum_score) out.push(`${ability} ${p.minimum_score} or higher`);
    }
    return out;
  }
  const p = (doc.prerequisites ?? {}) as { minimum_level?: number; feature_named?: string };
  if (p.minimum_level) out.push(`Level ${p.minimum_level}+`);
  if (p.feature_named) out.push(`${p.feature_named} Feature`);
  const options = str((doc.prerequisite_options as { desc?: unknown } | undefined)?.desc);
  if (options) out.push(options);
  return out;
}

const FEAT_TYPES: Record<string, string> = {
  origin: 'Origin feat',
  general: 'General feat',
  'fighting-style': 'Fighting Style feat',
  'epic-boon': 'Epic Boon feat',
};

function featKind(edition: SrdEdition, doc: SrdDoc): string {
  return edition === '2024' ? (FEAT_TYPES[str(doc.type)] ?? 'Feat') : 'Feat';
}

function invocationPrerequisites(doc: SrdDoc): string[] {
  const out: string[] = [];
  for (const p of (doc.prerequisites as Record<string, unknown>[]) ?? []) {
    if (p.type === 'level' && typeof p.level === 'number') out.push(`${ordinal(p.level)} level`);
    if (p.type === 'spell') out.push(`${humanize(lastSegment(p.spell))} cantrip`);
    if (p.type === 'feature') out.push(humanize(lastSegment(p.feature)));
  }
  return out;
}

/** Class level of a feature: a number in 2014 answers, `{ name: "Barbarian 3" }` in 2024 answers. */
function featureLevel(doc: SrdDoc): number | null {
  if (typeof doc.level === 'number') return doc.level;
  const match = /(\d+)\s*$/.exec(refName(doc.level));
  return match ? Number(match[1]) : null;
}

function classFeatureSource(doc: SrdDoc): string {
  const cls = refName(doc.class);
  const subclass = refName(doc.subclass);
  const level = featureLevel(doc);
  return [subclass ? `${cls} (${subclass})` : cls, level ?? ''].filter(Boolean).join(' ');
}

/** Short description shown under a search result, e.g. "Warlock 2" or "Origin feat · Level 4+". */
export function describeDoc(edition: SrdEdition, category: SrdCategory, doc: SrdDoc): string {
  switch (category) {
    case 'feats':
      return [featKind(edition, doc), ...featPrerequisites(edition, doc)].join(' · ');
    case 'invocations':
      return ['Eldritch invocation', ...invocationPrerequisites(doc)].join(' · ');
    case 'class-features':
      return classFeatureSource(doc);
    case 'backgrounds':
      return backgroundLine(edition, doc);
    case 'spells':
      return spellHeadline(doc);
    case 'equipment':
      return [equipmentKind(edition, doc), price(doc)].filter(Boolean).join(' · ');
    case 'magic-items':
      return magicItemKind(edition, doc);
    case 'monsters':
      return creatureKind(doc);
  }
}

/** "Small humanoid (goblinoid) · CR 1/4" (2024 creatures have no subtype). */
export function creatureKind(doc: SrdDoc): string {
  const type = str(doc.type);
  const subtype = str(doc.subtype);
  const kind = [str(doc.size), type && (subtype ? `${type} (${subtype})` : type)].filter(Boolean).join(' ');
  const cr = typeof doc.challenge_rating === 'number' ? `CR ${formatChallengeRating(doc.challenge_rating)}` : '';
  return [kind, cr].filter(Boolean).join(' · ');
}

/** 0.25 → "1/4", 0.125 → "1/8", 0.5 → "1/2", 5 → "5". */
export function formatChallengeRating(cr: number): string {
  if (cr > 0 && cr < 1) return `1/${Math.round(1 / cr)}`;
  return String(cr);
}

/** Names of a list of references, without the "Skill: " style prefixes: "Insight, Religion". */
function refNames(value: unknown): string {
  return (Array.isArray(value) ? value : [])
    .map((r) => refName(r).replace(/^(Skill|Tool|Saving Throw):\s*/i, ''))
    .filter(Boolean)
    .join(', ');
}

/**
 * "Background feature: Shelter of the Faithful" (2014 backgrounds have one feature) or
 * "Background · INT, WIS, CHA · Magic Initiate (Cleric)" (2024 backgrounds give ability scores and a feat).
 */
function backgroundLine(edition: SrdEdition, doc: SrdDoc): string {
  if (edition === '2014') {
    const feature = refName(doc.feature);
    return feature ? `Background feature: ${feature}` : 'Background';
  }
  return ['Background', refNames(doc.ability_scores), backgroundFeat(doc)].filter(Boolean).join(' · ');
}

function backgroundFeat(doc: SrdDoc): string {
  const feat = doc.feat as { name?: unknown; note?: unknown } | undefined;
  const name = str(feat?.name);
  const note = str(feat?.note);
  return name && note ? `${name} (${note})` : name;
}

/**
 * A background as a library feature. 2014: its feature (e.g. *Shelter of the Faithful*) with the background as
 * source. 2024 backgrounds have no feature of their own: the entry is the background with its ability scores,
 * feat, proficiencies and equipment.
 */
function backgroundFeature(edition: SrdEdition, doc: SrdDoc): Feature {
  const srd = srdLabel(edition);
  if (edition === '2014') {
    const feature = doc.feature as { name?: unknown; desc?: unknown } | undefined;
    const skills = refNames(doc.starting_proficiencies);
    return {
      name: str(feature?.name) || doc.name.trim(),
      description: [cleanText(feature?.desc), skills && `Background skill proficiencies: ${skills}`]
        .filter(Boolean)
        .join('\n'),
      source: `${doc.name.trim()} background · ${srd}`,
    };
  }
  const options = (doc.equipment_options as { desc?: unknown }[] | undefined) ?? [];
  const lines = [
    refNames(doc.ability_scores) && `Ability Scores: ${refNames(doc.ability_scores)}`,
    backgroundFeat(doc) && `Feat: ${backgroundFeat(doc)}`,
    refNames(doc.proficiencies) && `Proficiencies: ${refNames(doc.proficiencies)}`,
    ...options
      .map((o) => str(o.desc))
      .filter(Boolean)
      .map((d) => `Equipment: ${d}`),
  ];
  return { name: doc.name.trim(), description: lines.filter(Boolean).join('\n'), source: `Background · ${srd}` };
}

/** Converts a feat, class feature, invocation or background into a library feature. */
export function toFeature(edition: SrdEdition, category: SrdCategory, doc: SrdDoc): Feature {
  if (category === 'backgrounds') return backgroundFeature(edition, doc);
  const srd = srdLabel(edition);
  const name = displayName(doc.name);
  const paragraphs: string[] = [];
  let source: string;
  if (category === 'feats') {
    const prerequisites = featPrerequisites(edition, doc);
    if (prerequisites.length) paragraphs.push(`Prerequisite: ${prerequisites.join(', ')}`);
    paragraphs.push(docText(doc));
    const repeatable = str(doc.repeatable);
    if (repeatable) paragraphs.push(`Repeatable. ${repeatable}`);
    source = `${featKind(edition, doc)} · ${srd}`;
  } else if (category === 'invocations') {
    const prerequisites = invocationPrerequisites(doc);
    if (prerequisites.length) paragraphs.push(`Prerequisite: ${prerequisites.join(', ')}`);
    paragraphs.push(docText(doc));
    source = `Eldritch invocation · ${srd}`;
  } else {
    paragraphs.push(docText(doc));
    source = [classFeatureSource(doc), srd].filter(Boolean).join(' · ');
  }
  return { name, description: addUseButtons(addRollButtons(paragraphs.filter(Boolean).join('\n'))), source };
}

/** "Level 3 Evocation" or "Evocation cantrip". */
function spellHeadline(doc: SrdDoc): string {
  const level = typeof doc.level === 'number' ? doc.level : 0;
  const school = refName(doc.school);
  return level === 0 ? `${school} cantrip`.trim() : `Level ${level} ${school}`.trim();
}

/** Dice of the spell's base level, if they are plain dice notation (e.g. "8d6"; not "1d8 + MOD"). */
function spellDamage(doc: SrdDoc): string | undefined {
  const raw = Array.isArray(doc.damage) ? doc.damage[0] : doc.damage;
  const damage = raw as {
    damage_at_slot_level?: Record<string, string>;
    damage_at_character_level?: Record<string, string>;
  };
  const heal = doc.heal_at_slot_level as Record<string, string> | undefined;
  const table = damage?.damage_at_slot_level ?? damage?.damage_at_character_level ?? heal;
  if (!table) return undefined;
  const level = String(doc.level ?? '');
  const dice = table[level] ?? table['1'] ?? Object.values(table)[0];
  return dice && /d/.test(dice) && parseNotation(dice).ok ? dice.replace(/\s+/g, '') : undefined;
}

/** Converts a spell into a library spell with its casting details as separate fields, then the text. */
export function toSpell(edition: SrdEdition, doc: SrdDoc): LibrarySpell {
  const components = Array.isArray(doc.components) ? (doc.components as string[]).join(', ') : '';
  const material = str(doc.material);
  let duration = str(doc.duration);
  const concentration = doc.concentration === true || /^concentration/i.test(duration);
  if (concentration) duration = duration.replace(/^concentration,?\s*/i, '');
  if (concentration && duration) duration = duration[0].toUpperCase() + duration.slice(1);
  const higher = cleanText(doc.higher_level);
  const description = addUseButtons(
    addRollButtons([docText(doc), higher && `At higher levels. ${higher}`].filter(Boolean).join('\n')),
  );
  const spell: LibrarySpell = {
    name: doc.name.trim(),
    level: typeof doc.level === 'number' ? doc.level : 0,
    description,
    source: srdLabel(edition),
  };
  const details: Partial<Record<SpellDetailKey, string>> = {
    school: refName(doc.school),
    castingTime: `${str(doc.casting_time)}${doc.ritual === true ? ' or Ritual' : ''}`,
    range: str(doc.range),
    components: material ? `${components} (${material})` : components,
    duration,
  };
  for (const key of SPELL_DETAIL_KEYS) if (details[key]) spell[key] = details[key];
  if (concentration) spell.concentration = true;
  const damage = spellDamage(doc);
  if (damage) spell.damage = damage;
  return spell;
}

// ── Equipment ─────────────────────────────────────────────────────────────────────────────────────────

/** An SRD item as added to a stat sheet, with its full text for the search panel. */
export interface SrdItem extends EquipmentItem {
  name: string;
  quantity: number;
  /** Plain text shown when the result is opened: kind, cost and weight, stats, text, pack contents. */
  description: string;
  /** The prose of the entry (what the book says about the item), without kind, cost and stats. Added to the notes. */
  text?: string;
}

/** 2024 categories that only group others ("Weapons" next to "Martial Melee Weapons"). */
const BROAD_CATEGORIES = new Set([
  'weapons',
  'melee-weapons',
  'ranged-weapons',
  'martial-weapons',
  'simple-weapons',
  'armor',
  'tools',
  'adventuring-gear',
]);

/** What kind of item it is, e.g. "Martial Melee weapon", "Heavy armor", "Equipment Packs". */
function equipmentKind(edition: SrdEdition, doc: SrdDoc): string {
  if (edition === '2024') {
    const categories = (doc.equipment_categories as { index?: string; name?: string }[] | undefined) ?? [];
    const specific = categories.find((c) => !BROAD_CATEGORIES.has(c.index ?? '')) ?? categories[0];
    return str(specific?.name);
  }
  if (str(doc.category_range)) return `${str(doc.category_range)} weapon`;
  const armor = str(doc.armor_category);
  if (armor) return armor === 'Shield' ? 'Shield' : `${armor} armor`;
  return (
    refName(doc.gear_category) || str(doc.tool_category) || str(doc.vehicle_category) || refName(doc.equipment_category)
  );
}

/** The cost ("15 gp") and weight ("3 lb.") of an item. */
function costAndWeight(doc: SrdDoc): { cost: string; weight: string } {
  const cost = doc.cost as { quantity?: number; unit?: string } | undefined;
  return {
    cost: cost && typeof cost.quantity === 'number' ? `${cost.quantity} ${cost.unit ?? 'gp'}` : '',
    weight: typeof doc.weight === 'number' && doc.weight > 0 ? `${doc.weight} lb.` : '',
  };
}

/** "15 gp · 3 lb." */
function price(doc: SrdDoc): string {
  const { cost, weight } = costAndWeight(doc);
  return [cost, weight].filter(Boolean).join(' · ');
}

const rangeText = (value: unknown): string => {
  const r = value as { normal?: number; long?: number } | undefined;
  return r?.normal && r.long ? `${r.normal}/${r.long}` : '';
};

/** A weapon's damage ("1d8 slashing") and its other stats ("Versatile (1d10) · Mastery: Sap"). */
function weaponStats(doc: SrdDoc): { damage: string; rest: string; properties: string[] } {
  const damage = doc.damage as { damage_dice?: string; damage_type?: { name?: string } } | undefined;
  const parts: string[] = [];
  const damageText = damage?.damage_dice
    ? `${damage.damage_dice} ${str(damage.damage_type?.name).toLocaleLowerCase()}`.trim()
    : '';
  const twoHanded = (doc.two_handed_damage as { damage_dice?: string } | undefined)?.damage_dice;
  for (const p of (doc.properties as { index?: string; name?: string }[] | undefined) ?? []) {
    const extra =
      p.index === 'versatile'
        ? (twoHanded ?? '')
        : p.index === 'thrown'
          ? rangeText(doc.throw_range) || rangeText(doc.range)
          : p.index === 'ammunition'
            ? rangeText(doc.range)
            : '';
    parts.push(extra ? `${str(p.name)} (${extra})` : str(p.name));
  }
  const mastery = refName(doc.mastery);
  if (mastery) parts.push(`Mastery: ${mastery}`);
  return { damage: damageText, rest: parts.filter(Boolean).join(' · '), properties: parts.filter(Boolean) };
}

/** Armor: its armor class ("14 + Dex (max 2)", "+2" for shields) and the rest ("Str 15 · Stealth disadvantage"). */
function armorStats(doc: SrdDoc): { armorClass: string; rest: string } {
  const ac = doc.armor_class as { base?: number; dex_bonus?: boolean; max_bonus?: number } | undefined;
  if (!ac || typeof ac.base !== 'number') return { armorClass: '', rest: '' };
  const shield = /shield/i.test(doc.name) || str(doc.armor_category) === 'Shield';
  const armorClass = shield
    ? `+${ac.base}`
    : ac.dex_bonus
      ? `${ac.base} + Dex${ac.max_bonus ? ` (max ${ac.max_bonus})` : ''}`
      : `${ac.base}`;
  const parts: string[] = [];
  if (typeof doc.str_minimum === 'number' && doc.str_minimum > 0) parts.push(`Str ${doc.str_minimum}`);
  if (doc.stealth_disadvantage === true) parts.push('Stealth disadvantage');
  return { armorClass, rest: parts.join(' · ') };
}

/** The items of an equipment pack, or none. */
export function packContents(doc: SrdDoc): PackContent[] {
  return ((doc.contents as { item?: { name?: string }; quantity?: number }[] | undefined) ?? [])
    .map((c) => ({ name: str(c.item?.name).trim(), quantity: typeof c.quantity === 'number' ? c.quantity : 1 }))
    .filter((c) => c.name);
}

/** "Backpack, Bedroll, Torch ×10" */
export function contentsText(contents: readonly PackContent[]): string {
  return contents.map((c) => (c.quantity > 1 ? `${c.name} ×${c.quantity}` : c.name)).join(', ');
}

/** 2014: "Ring, rare (requires attunement)" (first paragraph); 2024: "Ring, Rare (requires attunement)". */
function magicItemKind(edition: SrdEdition, doc: SrdDoc): string {
  const first = cleanText(doc.desc).split('\n')[0] ?? '';
  if (edition === '2014') return first;
  const rarity = refName(doc.rarity);
  return `${[first, rarity].filter(Boolean).join(', ')}${doc.attunement === true ? ' (requires attunement)' : ''}`;
}

/** Converts SRD equipment or a magic item into a stat sheet item. Packs keep their contents for unpacking. */
export function toItem(edition: SrdEdition, category: SrdCategory, doc: SrdDoc): SrdItem {
  const name = doc.name.trim();
  if (category === 'magic-items') {
    const kind = magicItemKind(edition, doc);
    const text = addUseButtons(addRollButtons(cleanText(doc.desc).split('\n').slice(1).join('\n')));
    const rarity = rarityInText(kind);
    return {
      name,
      quantity: 1,
      notes: kind || undefined,
      ...(rarity ? { rarity } : {}),
      description: [kind, text].filter(Boolean).join('\n'),
      ...(text ? { text } : {}),
    };
  }
  const contents = packContents(doc);
  const weapon = weaponStats(doc);
  const armor = armorStats(doc);
  const acText = armor.armorClass.startsWith('+') ? `${armor.armorClass} AC` : `AC ${armor.armorClass}`;
  const stats = contents.length
    ? contentsText(contents)
    : [weapon.damage, weapon.rest].filter(Boolean).join(' · ') ||
      [armor.armorClass && acText, armor.rest].filter(Boolean).join(' · ');
  const extra = cleanText(doc.special ?? doc.notes);
  const description = [
    [equipmentKind(edition, doc), price(doc)].filter(Boolean).join(' · '),
    contents.length ? `Contains: ${stats}` : stats,
    docText(doc),
    extra,
  ]
    .filter(Boolean)
    .join('\n');
  const item: SrdItem = { name, quantity: typeof doc.quantity === 'number' ? doc.quantity : 1, description };
  const text = addUseButtons(addRollButtons([docText(doc), extra].filter(Boolean).join('\n')));
  if (text) item.text = text;
  // What fits a stat field goes there; the notes keep the rest (properties, mastery, strength, stealth).
  const notes = contents.length ? stats : weapon.damage || weapon.rest ? weapon.rest : armor.rest;
  if (notes) item.notes = notes;
  if (contents.length) item.contents = contents;
  Object.assign(item, itemStats(statFieldsOf(edition, doc, weapon, armor)));
  return item;
}

/** The structured stat fields of SRD equipment: damage, armor class, range, cost, weight and a tag for its kind. */
function statFieldsOf(
  edition: SrdEdition,
  doc: SrdDoc,
  weapon: { damage: string; properties?: string[] },
  armor: { armorClass: string },
): ItemStats {
  const { cost, weight } = costAndWeight(doc);
  const kind = equipmentKind(edition, doc).trim().toLocaleLowerCase();
  return {
    damage: weapon.damage,
    armorClass: armor.armorClass,
    range: rangeText(doc.range) || rangeText(doc.throw_range),
    cost,
    weight,
    // The kind of equipment and, for weapons, each property (finesse, light, versatile, mastery: sap, ...).
    tags: joinTags(kind ? [kind] : [], weapon.properties?.map(propertyTag)),
  };
}

const packKey = (name: string) => name.toLocaleLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ').trim();

/**
 * Looks up the contents of an equipment pack by name (e.g. a hand-typed "Explorer's pack"). With all editions
 * the 2024 pack is tried first. Null if no SRD pack has that name.
 */
export async function findPack(
  name: string,
  edition: SrdEditionChoice,
  fetchFn?: Fetch,
): Promise<{ edition: SrdEdition; contents: PackContent[] } | null> {
  const editions: SrdEdition[] = edition === 'all' ? ['2024', '2014'] : [edition];
  for (const e of editions) {
    const ref = (await listCategory(e, 'equipment', fetchFn)).find((r) => packKey(r.name) === packKey(name));
    if (!ref) continue;
    const contents = packContents(await getDetail(ref, fetchFn));
    if (contents.length) return { edition: e, contents };
  }
  return null;
}
