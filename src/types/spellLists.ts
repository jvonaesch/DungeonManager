import { z } from 'zod';
import { spellSchema } from './statSheet';

/**
 * Spell Lists (experimental): a file of spell lists, shown as cards like the roll tables of a Random Tables file. A
 * list holds spells with the same fields as the spells of a stat sheet. See docs/data/Spell Lists Format.md
 */
export const listedSpellSchema = z.looseObject({
  ...spellSchema.shape,
  id: z.string(),
});
export type ListedSpell = z.infer<typeof listedSpellSchema>;

export const spellListSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  /** In display order. */
  spells: z.array(listedSpellSchema),
});
export type SpellList = z.infer<typeof spellListSchema>;

export const spellListsSchema = z.looseObject({
  type: z.literal('spellLists'),
  version: z.literal(1),
  name: z.string(),
  /** In display order. */
  lists: z.array(spellListSchema),
});
export type SpellLists = z.infer<typeof spellListsSchema>;

export function newSpellLists(name: string): SpellLists {
  return { type: 'spellLists', version: 1, name, lists: [] };
}
