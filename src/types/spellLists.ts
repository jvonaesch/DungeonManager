import { z } from 'zod';
import { spellSchema } from './statSheet';

/**
 * Spell List (experimental): a file that is one list of spells, shown as one card per spell like the roll tables of a
 * Random Tables file. A spell has the fields of a stat sheet spell. See docs/data/Spell Lists Format.md
 */
export const listedSpellSchema = z.looseObject({
  ...spellSchema.shape,
  id: z.string(),
});
export type ListedSpell = z.infer<typeof listedSpellSchema>;

export const spellListsSchema = z.looseObject({
  type: z.literal('spellLists'),
  version: z.literal(1),
  name: z.string(),
  /** In display order. */
  spells: z.array(listedSpellSchema),
});
export type SpellLists = z.infer<typeof spellListsSchema>;

export function newSpellLists(name: string): SpellLists {
  return { type: 'spellLists', version: 1, name, spells: [] };
}
