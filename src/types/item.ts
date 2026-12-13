import { z } from 'zod';
import { equipmentItemSchema } from './statSheet';

/**
 * Item: a file that is one item (its own name, notes and pack contents). Stat sheet items and item cards of a card
 * index can link to it (`link.file` without `link.item`) and then show its description. Like an item card it has
 * no quantity: only stat sheets count items. See docs/data/Item Format.md
 */
const { quantity: _quantity, ...itemShape } = equipmentItemSchema.shape;
void _quantity;
export const itemFileSchema = z.looseObject({
  type: z.literal('item'),
  version: z.literal(1),
  ...itemShape,
  /** Path to an image inside the campaign folder (like a stat sheet's `portrait`), shown at the top of the item file. */
  picture: z.string().optional(),
});
export type ItemFile = z.infer<typeof itemFileSchema>;

export function newItemFile(name: string): ItemFile {
  return { type: 'item', version: 1, name };
}
