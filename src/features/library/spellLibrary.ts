import { z } from 'zod';
import type { Spell } from '../../types/statSheet';
import { createLibraryStore, libraryHelpers, type LibraryConfig } from './libraryStore';

/**
 * Spell library: spells saved for re-use, with a campaign and a global library like the feature library.
 * See docs/ui/Library.md
 */
export const SPELL_LIBRARY_FILE = '.dungeon-manager/spell-library.json';

/** A spell in the library: the fields of a stat sheet spell without `prepared`, plus where it comes from. */
export type LibrarySpell = Pick<
  Spell,
  'name' | 'level' | 'description' | 'damage' | SpellDetailKey | 'concentration'
> & {
  source?: string;
};

/** Text details of a spell besides its description, in the order they are shown. */
export const SPELL_DETAIL_KEYS = ['school', 'castingTime', 'range', 'components', 'duration'] as const;
export type SpellDetailKey = (typeof SPELL_DETAIL_KEYS)[number];
export const SPELL_DETAIL_LABELS: Record<SpellDetailKey, string> = {
  school: 'School',
  castingTime: 'Casting time',
  range: 'Range',
  components: 'Components',
  duration: 'Duration',
};

const librarySpellSchema = z.object({
  name: z.string(),
  level: z.number().int().min(0).max(9),
  description: z.string().optional(),
  damage: z.string().optional(),
  school: z.string().optional(),
  castingTime: z.string().optional(),
  range: z.string().optional(),
  components: z.string().optional(),
  duration: z.string().optional(),
  concentration: z.boolean().optional(),
  source: z.string().optional(),
});

/** Keeps only the library fields of a spell, without empty optional ones. */
export function toLibrarySpell(spell: LibrarySpell): LibrarySpell {
  const entry: LibrarySpell = { name: spell.name.trim(), level: spell.level };
  if (spell.description?.trim()) entry.description = spell.description;
  if (spell.damage?.trim()) entry.damage = spell.damage.trim();
  for (const key of SPELL_DETAIL_KEYS) {
    const value = spell[key]?.trim();
    if (value) entry[key] = value;
  }
  if (spell.concentration) entry.concentration = true;
  if (spell.source?.trim()) entry.source = spell.source.trim();
  return entry;
}

/** Label and value of the casting details of a spell that are set, in display order. */
export function spellDetailRows(spell: Pick<Spell, SpellDetailKey | 'concentration'>): [string, string][] {
  const rows = SPELL_DETAIL_KEYS.filter((key) => spell[key]).map(
    (key) => [SPELL_DETAIL_LABELS[key], spell[key]!] as [string, string],
  );
  if (spell.concentration) {
    const i = rows.findIndex(([label]) => label === SPELL_DETAIL_LABELS.duration);
    const duration = i >= 0 ? `Concentration, ${rows[i][1]}` : 'Concentration';
    if (i >= 0) rows[i] = [SPELL_DETAIL_LABELS.duration, duration];
    else rows.push([SPELL_DETAIL_LABELS.duration, duration]);
  }
  return rows;
}

/** Headings of spell levels, by level. */
export const SPELL_LEVEL_NAMES = [
  'Cantrips',
  '1st level',
  '2nd level',
  '3rd level',
  '4th level',
  '5th level',
  '6th level',
  '7th level',
  '8th level',
  '9th level',
];

/** "Cantrip", "Level 3", … */
export const spellLevelLabel = (level: number) => (level === 0 ? 'Cantrip' : `Level ${level}`);

const config: LibraryConfig<LibrarySpell> = {
  file: SPELL_LIBRARY_FILE,
  itemsKey: 'spells',
  storageName: 'dm-spell-library',
  noun: 'spell',
  schema: librarySpellSchema,
  normalize: toLibrarySpell,
  searchText: (s) => `${s.name} ${spellLevelLabel(s.level)} ${s.school ?? ''} ${s.source ?? ''} ${s.description ?? ''}`,
  // Spells link to the global library directly (it is the top of the hierarchy), so using one copies nothing.
  copyOnUse: false,
};

const helpers = libraryHelpers(config);
export const upsertSpell = helpers.upsert;
export const hasSpell = helpers.has;
export const searchSpells = helpers.search;
export const parseSpellLibrary = helpers.parse;
export const serializeSpellLibrary = helpers.serialize;

export const useSpellLibrary = createLibraryStore(config);

/**
 * Whether a spell's dice are damage or healing. The spell only stores the dice, so it is read from the description:
 * a spell that restores hit points and deals no damage heals ("A creature you touch regains a number of hit points").
 */
export function spellRollKind(spell: Pick<Spell, 'description'>): 'damage' | 'healing' {
  const text = spell.description ?? '';
  return /\b(regains?|restores?|heals?|healing)\b/i.test(text) && !/\bdamage\b/i.test(text) ? 'healing' : 'damage';
}
