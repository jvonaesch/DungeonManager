import { libraryFallback } from '../library/libraryRef';
import type { CardIndex, ItemCard } from '../../types/cardIndex';
import type { ItemFile } from '../../types/item';
import type { EquipmentItem, ItemLink } from '../../types/statSheet';
import type { LibraryItem } from '../library/itemLibrary';
import { ITEM_STAT_KEYS, itemStats } from './itemFields';

/**
 * Item links, like spell links (`spell-list/spellLinks.ts`): an item can stand for an item of the global library, of
 * the campaign library or an item card of a card index. The hierarchy is global library, campaign library, card
 * indexes, stat sheet items; an item with `link.sync` shows the content of its source, which may itself be linked on.
 * The quantity is not part of the content: it only exists on stat sheets and stays the item's own.
 * Plain data code; `useItemLookup.ts` supplies the data. See docs/ui/Item Links.md
 */

/** The fields a link copies from its source (everything but the item's own state: id, quantity, link). */
export const ITEM_LINKED_FIELDS = ['name', 'notes', 'contents', ...ITEM_STAT_KEYS] as const;

type Linkable = Pick<EquipmentItem, 'name' | 'link'>;
type Source = (LibraryItem | ItemCard | ItemFile) & { link?: ItemLink };

/** Looks up what a link points at; undefined when it is missing (or not loaded yet). */
export interface ItemLookup {
  /** An item of the global library (the top of the hierarchy). */
  global: (name: string) => LibraryItem | undefined;
  library: (name: string) => LibraryItem | undefined;
  card: (file: string, id: string) => ItemCard | undefined;
  /** An item file (`type: item`), by path. */
  file: (path: string) => ItemFile | undefined;
}

const key = (name: string) => name.trim().toLocaleLowerCase();

/**
 * The link that is followed: a link to a card or item file that also names a library item (see `libraryFallback`)
 * falls back to the library item while the card or file is missing. See docs/ui/Library Links.md#Fallback to the library
 */
export function effectiveItemLink(link: ItemLink, lookup: ItemLookup): ItemLink {
  if (link.file && (link.global || link.library)) {
    const there = link.item ? lookup.card(link.file, link.item) : lookup.file(link.file);
    if (!there) {
      const { file: _file, item: _item, ...rest } = link;
      void _file;
      void _item;
      return rest;
    }
  }
  return link;
}

/** The item a link points at, without following its own link. */
export function itemLinkSource(link: ItemLink, lookup: ItemLookup): Source | undefined {
  link = effectiveItemLink(link, lookup);
  if (link.file && link.item) return lookup.card(link.file, link.item);
  if (link.file) return lookup.file(link.file);
  if (link.library) return lookup.library(link.library);
  if (link.global) return lookup.global(link.global);
  return undefined;
}

/** A string that stands for what a link points at, to detect cycles. */
export const itemLinkKey = (link: ItemLink) =>
  link.file
    ? `${link.file}\n${link.item ?? ''}`
    : link.global
      ? `global\n${key(link.global)}`
      : `lib\n${key(link.library ?? '')}`;

/** `item` with the content of its source: its own fields stay when it is not synced or the source is missing. */
export function resolveItem<T extends Linkable>(item: T, lookup: ItemLookup, seen: string[] = []): T {
  const link = item.link;
  if (!link?.sync) return item;
  const id = itemLinkKey(link);
  if (seen.includes(id) || seen.length > 4) return item;
  const found = itemLinkSource(link, lookup);
  if (!found) return item;
  const source = resolveItem(found as unknown as T, lookup, [...seen, id]);
  const merged = { ...item } as Record<string, unknown>;
  for (const field of ITEM_LINKED_FIELDS) {
    const value = (source as Record<string, unknown>)[field];
    if (value === undefined) delete merged[field];
    else merged[field] = value;
  }
  return merged as T;
}

/** The library an item updates from (a synced link to it), or undefined: saving to that library is redundant. */
export const syncedLibraryOf = (item: Pick<EquipmentItem, 'link'>): 'global' | 'campaign' | undefined =>
  !item.link?.sync || item.link.file
    ? undefined
    : item.link.global
      ? 'global'
      : item.link.library
        ? 'campaign'
        : undefined;

/** Whether the link is set and keeps the item up to date. */
export const isItemSynced = (item: Pick<EquipmentItem, 'link'>) => !!item.link?.sync;

/** A link to an item card of a card index file. */
export const cardLink = (file: string, item: string, sync = true, origin?: ItemLink): ItemLink => ({
  file,
  item,
  ...libraryFallback(origin),
  ...(sync ? { sync } : {}),
});
/** A link to an item file. */
export const itemFileLink = (file: string, sync = true, origin?: ItemLink): ItemLink => ({
  file,
  ...libraryFallback(origin),
  ...(sync ? { sync } : {}),
});
/** A link to an item of the campaign library. */
export const libraryItemLink = (name: string, sync = true): ItemLink => ({
  library: name,
  ...(sync ? { sync } : {}),
});
/** A link to an item of the global library. */
export const globalItemLink = (name: string, sync = true): ItemLink => ({
  global: name,
  ...(sync ? { sync } : {}),
});

/** What a link points at, for messages: `global library`, `campaign library` or `card index`. */
export const itemLinkWhere = (link: ItemLink) =>
  link.global ? 'global library' : link.file ? (link.item ? 'card index' : 'item file') : 'campaign library';

/** Changes whether a linked item follows its source: switching it off keeps what is shown as the item's own copy. */
export function setItemSync<T extends Linkable>(item: T, sync: boolean, lookup: ItemLookup): T {
  if (!item.link) return item;
  if (sync) return resolveItem({ ...item, link: { ...item.link, sync: true } }, lookup);
  const baked = resolveItem(item, lookup);
  const link = { ...item.link };
  delete link.sync;
  return { ...baked, link };
}

/** `item` without its link, keeping the content it shows now. */
export function unlinkItem<T extends Linkable>(item: T, lookup: ItemLookup): T {
  const baked = { ...resolveItem(item, lookup) };
  delete baked.link;
  return baked;
}

/** An item that follows `link` with the content of its source and its own quantity. */
export function linkedSheetItem(
  source: LibraryItem | ItemCard | ItemFile,
  link: ItemLink,
  quantity = 1,
): EquipmentItem {
  const item: EquipmentItem = { name: source.name, quantity, link };
  if (source.notes) item.notes = source.notes;
  if (source.contents?.length) item.contents = source.contents;
  Object.assign(item, itemStats(source));
  return item;
}

/** The item cards of a card index. */
const cardsOfIndex = (file: CardIndex | undefined): ItemCard[] =>
  (file?.cards?.filter((c) => c.kind === 'item') as ItemCard[] | undefined) ?? [];

/** A lookup over card index and item files by path and the item libraries. */
export function makeItemLookup(
  files: Record<string, CardIndex | ItemFile | undefined>,
  library: readonly LibraryItem[],
  global: readonly LibraryItem[] = [],
): ItemLookup {
  return {
    global: (name) => global.find((i) => key(i.name) === key(name)),
    library: (name) => library.find((i) => key(i.name) === key(name)),
    card: (file, id) => cardsOfIndex(files[file] as CardIndex | undefined).find((c) => c.id === id),
    file: (path) => {
      const found = files[path];
      return found && 'type' in found && found.type === 'item' ? found : undefined;
    },
  };
}

/** Paths of the card index and item files the links of `items` point at. */
export function linkedItemFiles(items: readonly Pick<EquipmentItem, 'link'>[]): string[] {
  return [...new Set(items.flatMap((i) => (i.link?.file ? [i.link.file] : [])))];
}

/**
 * A sheet item dropped into a card index becomes a card of it, and the sheet's item is linked to that card when the
 * drag ends (the sheet does that, see `takeSheetItemLink`). Keyed by the sheet's path and the item's index.
 */
const sheetLinks = new Map<string, ItemLink>();
export function markSheetItemLink(file: string, index: number, link: ItemLink) {
  sheetLinks.set(`${file}\n${index}`, link);
}
export function takeSheetItemLink(file: string, index: number): ItemLink | null {
  const key = `${file}\n${index}`;
  const link = sheetLinks.get(key) ?? null;
  sheetLinks.delete(key);
  return link;
}
