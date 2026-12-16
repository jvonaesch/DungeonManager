import { equipmentItemSchema, type PackContent } from '../../types/statSheet';
import { itemStats } from '../items/itemFields';
import { createLibraryStore, libraryHelpers, type LibraryConfig } from './libraryStore';

/**
 * Item library: items saved for re-use as item cards, with a campaign and a global library like the feature library.
 * An entry has no quantity (only stat sheets count their items). See docs/ui/Library.md
 */
export const ITEM_LIBRARY_FILE = '.dungeon-manager/item-library.json';

/** An item in the library: the fields of a stat sheet item without its quantity. */
export interface LibraryItem {
  name: string;
  notes?: string;
  contents?: PackContent[];
  damage?: string;
  armorClass?: string;
  range?: string;
  cost?: string;
  weight?: string;
  rarity?: string;
  tags?: string[];
}

const librarySchema = equipmentItemSchema.omit({ quantity: true, link: true });

/** Keeps only the library fields of an item (name, notes, pack contents), without empty optional ones. */
export function toLibraryItem(item: LibraryItem & { quantity?: number }): LibraryItem {
  const entry: LibraryItem = { name: item.name.trim() };
  if (item.notes?.trim()) entry.notes = item.notes.trim();
  if (item.contents?.length) entry.contents = item.contents;
  Object.assign(entry, itemStats(item));
  return entry;
}

const config: LibraryConfig<LibraryItem> = {
  file: ITEM_LIBRARY_FILE,
  itemsKey: 'items',
  storageName: 'dm-item-library',
  noun: 'item',
  schema: librarySchema as unknown as LibraryConfig<LibraryItem>['schema'],
  normalize: toLibraryItem,
  searchText: (i) =>
    `${i.name} ${i.notes ?? ''} ${(i.contents ?? []).map((c) => c.name).join(' ')} ${(i.tags ?? []).join(' ')} ${i.rarity ?? ''}`,
  // Items link to the global library directly (it is the top of the hierarchy), so using one copies nothing.
  copyOnUse: false,
};

const helpers = libraryHelpers(config);
export const upsertItem = helpers.upsert;
export const removeItem = helpers.remove;
export const hasItem = helpers.has;
export const searchItems = helpers.search;
export const parseItemLibrary = helpers.parse;
export const serializeItemLibrary = helpers.serialize;

export const useItemLibrary = createLibraryStore(config);
