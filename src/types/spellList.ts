import { z } from 'zod';
import { spellSchema } from './statSheet';

/**
 * Spell List (DEPRECATED, no new features: use the spell cards of a card index): a file that is one list of spells, shown as one card per spell like the roll tables of a
 * Random Tables file. A spell has the fields of a stat sheet spell. See docs/data/Spell List Format.md
 */
export const listedSpellSchema = z.looseObject({
  ...spellSchema.shape,
  id: z.string(),
});
export type ListedSpell = z.infer<typeof listedSpellSchema>;

export const spellListSchema = z.looseObject({
  type: z.literal('spellList'),
  version: z.literal(1),
  name: z.string(),
  /** In display order. */
  spells: z.array(listedSpellSchema),
});
export type SpellList = z.infer<typeof spellListSchema>;

export function newSpellList(name: string): SpellList {
  return { type: 'spellList', version: 1, name, spells: [] };
}
