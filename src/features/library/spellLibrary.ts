import { z } from 'zod';
import type { Spell } from '../../types/statSheet';
import { createLibraryStore, libraryHelpers, type LibraryConfig } from './libraryStore';

/**
 * Spell library: spells saved for re-use, with a campaign and a global library like the feature library.
 * See docs/ui/Feature Library.md
 */
export const SPELL_LIBRARY_FILE = '.dungeon-manager/spell-library.json';

/** A spell in the library: the fields of a stat sheet spell without `prepared`, plus where it comes from. */
export type LibrarySpell = Pick<Spell, 'name' | 'level' | 'description' | 'damage'> & { source?: string };

const librarySpellSchema = z.object({
  name: z.string(),
  level: z.number().int().min(0).max(9),
  description: z.string().optional(),
  damage: z.string().optional(),
  source: z.string().optional(),
});

/** Keeps only the library fields of a spell, without empty optional ones. */
export function toLibrarySpell(spell: LibrarySpell): LibrarySpell {
  const entry: LibrarySpell = { name: spell.name.trim(), level: spell.level };
  if (spell.description?.trim()) entry.description = spell.description;
  if (spell.damage?.trim()) entry.damage = spell.damage.trim();
  if (spell.source?.trim()) entry.source = spell.source.trim();
  return entry;
}

/** "Cantrip", "Level 3", … */
export const spellLevelLabel = (level: number) => (level === 0 ? 'Cantrip' : `Level ${level}`);

const config: LibraryConfig<LibrarySpell> = {
  file: SPELL_LIBRARY_FILE,
  itemsKey: 'spells',
  storageName: 'dm-spell-library',
  noun: 'spell',
  schema: librarySpellSchema,
  normalize: toLibrarySpell,
  searchText: (s) => `${s.name} ${spellLevelLabel(s.level)} ${s.source ?? ''} ${s.description ?? ''}`,
};

const helpers = libraryHelpers(config);
export const upsertSpell = helpers.upsert;
export const hasSpell = helpers.has;
export const searchSpells = helpers.search;
export const parseSpellLibrary = helpers.parse;
export const serializeSpellLibrary = helpers.serialize;

export const useSpellLibrary = createLibraryStore(config);
