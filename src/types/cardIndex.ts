import { z } from 'zod';
import { listedSpellSchema } from './spellList';
import { equipmentItemSchema, featureSchema } from './statSheet';
import { rollTableSchema } from './tables';

/**
 * Card Index: a file that holds cards of any kind in one list: roll tables, spells, features, items
 * and stat sheets. Every card has an `id` (unique in the file) and a `kind`; the rest of a card are the fields of
 * that kind's own data (a table of a Random Tables file, a spell of a Spell List file, a feature or an equipment item
 * of a stat sheet), or for `stat` a link to a stat sheet file. See docs/data/Card Index Format.md
 */
export const tableCardSchema = z.looseObject({ ...rollTableSchema.shape, kind: z.literal('table') });
export const spellCardSchema = z.looseObject({ ...listedSpellSchema.shape, kind: z.literal('spell') });
export const featureCardSchema = z.looseObject({ ...featureSchema.shape, id: z.string(), kind: z.literal('feature') });
/** An item card has no quantity: that only exists on stat sheets (a quantity left in an older file is ignored). */
const { quantity: _quantity, ...itemShape } = equipmentItemSchema.shape;
void _quantity;
export const itemCardSchema = z.looseObject({ ...itemShape, id: z.string(), kind: z.literal('item') });
/** A stat card shows a stat sheet of the campaign (like a member of a party); it keeps no copy of the sheet. */
export const statCardSchema = z.looseObject({
  kind: z.literal('stat'),
  id: z.string(),
  /** Path (relative to the campaign root) of the stat sheet; removed when that file is deleted. */
  file: z.string().optional(),
  /** The sheet's name as last seen, shown while the sheet is not loaded or when it is missing. */
  name: z.string(),
});

/**
 * A file card shows any file of the campaign (a text, initiative, party, tables file, ...) as a preview of that file's
 * own view; it keeps no copy. `heading` narrows it to a heading of a text or one card / table / spell of a file.
 */
export const fileCardSchema = z.looseObject({
  kind: z.literal('file'),
  id: z.string(),
  /** Path (relative to the campaign root) of the file shown. */
  file: z.string(),
  /** The file's name as last seen, shown while the file is not loaded or when it is missing. */
  name: z.string(),
  /** A heading of a text, or the name of one table, spell or card of the file: only that part is shown. */
  heading: z.string().optional(),
});

/** A picture card shows an image file of the campaign (any picture type) at full width; it keeps no copy of it. */
export const pictureCardSchema = z.looseObject({
  kind: z.literal('picture'),
  id: z.string(),
  /** Path (relative to the campaign root) of the image; removed when that file is deleted. */
  file: z.string().optional(),
  /** The card's title: the file's name when it was added. */
  name: z.string(),
  /** A line under the image (inline markdown). */
  caption: z.string().optional(),
});

export const cardSchema = z.discriminatedUnion('kind', [
  tableCardSchema,
  spellCardSchema,
  featureCardSchema,
  itemCardSchema,
  statCardSchema,
  fileCardSchema,
  pictureCardSchema,
]);
export type Card = z.infer<typeof cardSchema>;
export type CardKind = Card['kind'];
export type TableCard = z.infer<typeof tableCardSchema>;
export type SpellCard = z.infer<typeof spellCardSchema>;
export type FeatureCard = z.infer<typeof featureCardSchema>;
export type ItemCard = z.infer<typeof itemCardSchema>;
export type StatCard = z.infer<typeof statCardSchema>;
export type FileCard = z.infer<typeof fileCardSchema>;
export type PictureCard = z.infer<typeof pictureCardSchema>;

export const cardIndexSchema = z.looseObject({
  type: z.literal('cardIndex'),
  version: z.literal(1),
  name: z.string(),
  /** In display order. */
  cards: z.array(cardSchema),
});
export type CardIndex = z.infer<typeof cardIndexSchema>;

export function newCardIndex(name: string): CardIndex {
  return { type: 'cardIndex', version: 1, name, cards: [] };
}

export const CARD_KINDS: readonly CardKind[] = ['table', 'spell', 'feature', 'item', 'stat', 'file', 'picture'];

/** What each kind is called, singular, for menus and messages. */
export const cardKindLabels: Record<CardKind, string> = {
  table: 'Random table',
  spell: 'Spell',
  feature: 'Feature',
  item: 'Item',
  stat: 'Stat sheet',
  file: 'File',
  picture: 'Picture',
};
