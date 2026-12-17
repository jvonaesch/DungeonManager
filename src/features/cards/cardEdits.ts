import type {
  Card,
  CardIndex,
  CardKind,
  FeatureCard,
  ItemCard,
  SpellCard,
  StatCard,
  FileCard,
  PictureCard,
  TableCard,
} from '../../types/cardIndex';
import type { SpellList } from '../../types/spellList';
import type { EquipmentItem, Feature, ItemLink, Spell, StatSheet } from '../../types/statSheet';
import type { RollTable, Tables } from '../../types/tables';
import { itemStats, type ItemStats } from '../items/itemFields';
import type { LibrarySpell } from '../library/spellLibrary';
import { listedSpell } from '../spell-list/spellListEdits';
import { copyTable, newId } from '../tables/tableEdits';

/**
 * Changes to a card index file: adding, converting, moving and removing cards of any kind. Every function returns a new
 * file and leaves the old one alone. Mirrors tables/tableEdits.ts and spell-list/spellListEdits.ts.
 * See docs/ui/Card Index View.md
 */

/** Drag data of a card of a card index (JSON `{ file, card }`), for reordering and moving it into other card indexes. */
export const CARD_DRAG_TYPE = 'application/x-dungeon-manager-card';
/** Drag data of a feature (JSON `{ file, feature }`): a feature of a stat sheet or a feature card. Dropped, it is copied. */
export const FEATURE_DRAG_TYPE = 'application/x-dungeon-manager-feature';
/**
 * Drag data of an equipment item (JSON `{ file, item, id?, index? }`): an item of a stat sheet (`index` in its equipment,
 * `item` as shown) or an item card (`id`). Dropped, it is copied and linked to where it came from (see Item Links).
 */
export const ITEM_DRAG_TYPE = 'application/x-dungeon-manager-item';

const ids = (file: CardIndex) => file.cards.map((c) => c.id);

/** Cards of one kind, typed. */
export function cardsOf<K extends CardKind>(file: CardIndex, kind: K): Extract<Card, { kind: K }>[] {
  return file.cards.filter((c): c is Extract<Card, { kind: K }> => c.kind === kind);
}

/** A card id for `kind` that no card of the file has yet. */
export const freshId = (file: CardIndex, kind: CardKind) => newId(kind, ids(file));

/** A blank card of a kind. Stat cards need a sheet: use `statCard`. */
export function newCard(file: CardIndex, kind: Exclude<CardKind, 'stat' | 'file' | 'picture'>): Card {
  const id = newId(kind, ids(file));
  switch (kind) {
    case 'table':
      return { kind, id, name: '', rows: [] };
    case 'spell':
      return { kind, id, name: '', level: 1 };
    case 'feature':
      return { kind, id, name: '', description: '' };
    case 'item':
      return { kind, id, name: '' };
  }
}

/**
 * Adds a card at `index`. A linked feature, item, spell or table card takes the place of an own (unlinked) card of the
 * same kind and exactly the same name instead (it keeps that card's id and position): dropping a library entry on what
 * it is named after links it. See docs/ui/Drag and Drop.md#Same name
 */
export function addCard(file: CardIndex, card: Card, index?: number): CardIndex {
  const key = (c: Card) => ('name' in c && typeof c.name === 'string' ? c.name.trim().toLocaleLowerCase() : '');
  const own =
    (card as { link?: unknown }).link && key(card)
      ? file.cards.find((c) => c.kind === card.kind && !(c as { link?: unknown }).link && key(c) === key(card))
      : undefined;
  if (own) return replaceCard(file, { ...card, id: own.id } as Card);
  const at = Math.max(0, Math.min(file.cards.length, index ?? file.cards.length));
  return { ...file, cards: [...file.cards.slice(0, at), card, ...file.cards.slice(at)] };
}

export function updateCard(file: CardIndex, id: string, patch: Partial<Card>): CardIndex {
  return { ...file, cards: file.cards.map((c) => (c.id === id ? ({ ...c, ...patch } as Card) : c)) };
}

/** Replaces a card (same id) with another version of it. */
export function replaceCard(file: CardIndex, card: Card): CardIndex {
  return { ...file, cards: file.cards.map((c) => (c.id === card.id ? card : c)) };
}

export function removeCard(file: CardIndex, id: string): CardIndex {
  return { ...file, cards: file.cards.filter((c) => c.id !== id) };
}

/** Moves a card to `index` (in the list without it), clamped. */
export function moveCard(file: CardIndex, id: string, index: number): CardIndex {
  const card = file.cards.find((c) => c.id === id);
  if (!card) return file;
  const rest = file.cards.filter((c) => c.id !== id);
  const at = Math.max(0, Math.min(rest.length, index));
  return { ...file, cards: [...rest.slice(0, at), card, ...rest.slice(at)] };
}

/** Moves a dragged card before or after another card of the same file. */
export function dropCard(file: CardIndex, id: string, onto: string, after: boolean): CardIndex {
  if (id === onto) return file;
  const rest = file.cards.filter((c) => c.id !== id);
  const target = rest.findIndex((c) => c.id === onto);
  if (target < 0) return file;
  return moveCard(file, id, target + (after ? 1 : 0));
}

/** Swaps two cards (a card dropped onto the middle of another card). */
export function swapCards(file: CardIndex, a: string, b: string): CardIndex {
  const i = file.cards.findIndex((c) => c.id === a);
  const j = file.cards.findIndex((c) => c.id === b);
  if (i < 0 || j < 0 || i === j) return file;
  const cards = [...file.cards];
  [cards[i], cards[j]] = [cards[j], cards[i]];
  return { ...file, cards };
}

/** Reads the drag data of a card, or null when it is not one. */
export function readCardDrag(text: string): { file: string; card: Card } | null {
  try {
    const data = JSON.parse(text) as { file?: unknown; card?: Partial<Card> };
    if (typeof data.file !== 'string' || !data.card) return null;
    if (typeof data.card.id !== 'string' || typeof data.card.kind !== 'string') return null;
    return { file: data.file, card: data.card as Card };
  } catch {
    return null;
  }
}

/** Reads the drag data of a feature, or null when it is not one. */
export function readFeatureDrag(text: string): { file: string; feature: Feature } | null {
  try {
    const data = JSON.parse(text) as { file?: unknown; feature?: Partial<Feature> };
    if (typeof data.file !== 'string' || typeof data.feature?.name !== 'string') return null;
    return { file: data.file, feature: { ...data.feature, description: data.feature.description ?? '' } as Feature };
  } catch {
    return null;
  }
}

/** Reads the drag data of an equipment item, or null when it is not one. */
export function readItemDrag(text: string): { file: string; item: EquipmentItem; id?: string; index?: number } | null {
  try {
    const data = JSON.parse(text) as { file?: unknown; item?: Partial<EquipmentItem>; id?: unknown; index?: unknown };
    if (typeof data.file !== 'string' || typeof data.item?.name !== 'string') return null;
    return {
      file: data.file,
      item: data.item as EquipmentItem,
      ...(typeof data.id === 'string' ? { id: data.id } : {}),
      ...(typeof data.index === 'number' ? { index: data.index } : {}),
    };
  } catch {
    return null;
  }
}

/** Drops the card-only fields (`id`, `kind`) of a card to get what a stat sheet stores. */
const content = <T extends { id: string; kind: string }>(card: T) => {
  const { id: _id, kind: _kind, ...rest } = card;
  void _id;
  void _kind;
  return rest;
};

/** A feature of a stat sheet from a feature card. */
export const featureOfCard = (card: FeatureCard): Feature => content(card) as Feature;
/** An equipment item from an item card; it has no quantity (only stat sheets count items). */
export const itemOfCard = (card: ItemCard): EquipmentItem => {
  const { quantity: _quantity, ...rest } = content(card) as EquipmentItem;
  void _quantity;
  return rest;
};

/** An item to put on a stat sheet from a dragged item or an item card: a stat sheet counts its items, so at least one. */
export const sheetItem = (item: EquipmentItem): EquipmentItem => ({ ...item, quantity: item.quantity ?? 1 });

export function featureCard(file: CardIndex, feature: Feature): FeatureCard {
  return { ...feature, kind: 'feature', id: newId('feature', ids(file)) };
}

/**
 * An item card from a stat sheet item or a library item; the quantity of a stat sheet item is left behind. Only a link
 * to a library stays (a link to a card index file would point at another file's card).
 */
export function itemCard(
  file: CardIndex,
  item: ItemStats & {
    name: string;
    notes?: string;
    contents?: EquipmentItem['contents'];
    quantity?: number;
    link?: ItemLink;
  },
): ItemCard {
  const card: ItemCard = { name: item.name, kind: 'item', id: newId('item', ids(file)) };
  if (item.notes) card.notes = item.notes;
  if (item.contents) card.contents = item.contents;
  Object.assign(card, itemStats(item));
  // A link to a library item or an item file is kept; a link to a card of an index only stays with its sheet item.
  if (item.link?.library || item.link?.global || (item.link?.file && !item.link.item)) card.link = item.link;
  return card;
}

/** A stat card for a stat sheet of the campaign. */
export function statCard(file: CardIndex, path: string, sheet: Pick<StatSheet, 'name'>): StatCard {
  return { kind: 'stat', id: newId('stat', ids(file)), file: path, name: sheet.name.trim() };
}

/** A picture card for an image file of the campaign. */
export function pictureCard(file: CardIndex, path: string, name: string): PictureCard {
  return { kind: 'picture', id: newId('picture', ids(file)), file: path, name: name.trim() };
}

/** A file card for any file of the campaign (optionally only a heading or one card of it). */
export function fileCard(file: CardIndex, path: string, name: string, heading?: string): FileCard {
  return {
    kind: 'file',
    id: newId('file', ids(file)),
    file: path,
    name: name.trim(),
    ...(heading ? { heading } : {}),
  };
}

/** A spell from a library, another file or a stat sheet as a card of `file`: fresh id, no `prepared`, only a library link. */
export function spellCard(file: CardIndex, spell: LibrarySpell | SpellCard | Spell): SpellCard {
  return { ...listedSpell(asSpellList(file), spell), kind: 'spell', id: newId('spell', ids(file)) };
}

/** The table of a table card, as a table of a Random Tables file (without `kind`). */
export const tableOfCard = (card: TableCard): RollTable => card as unknown as RollTable;

/** A table from a tables file or the library as a card of `file`, with fresh row ids. */
export function tableCard(
  file: CardIndex,
  table: RollTable,
  from?: { path: string; into: string; ref?: string },
): TableCard {
  const copy = copyTable(asTables(file), table, from);
  return { ...copy, kind: 'table', id: newId('table', ids(file)) };
}

/** A one-table file around a table card: the card is drawn and edited by the Random Tables view. */
export function miniTables(card: TableCard, name = ''): Tables {
  return { type: 'tables', version: 1, name, tables: [card as unknown as RollTable] };
}

/** The card after an edit of its mini file; `null` when the table left the file (it was moved into another one). */
export function tableFromMini(mini: Tables, card: TableCard): TableCard | null {
  const table = mini.tables[0];
  return table ? ({ ...card, ...table, kind: 'table', id: card.id } as TableCard) : null;
}

/** A one-spell file around a spell card, drawn and edited by the Spell List view. */
export function miniSpells(card: SpellCard, name = ''): SpellList {
  return { type: 'spellList', version: 1, name, spells: [card] };
}

export function spellFromMini(mini: SpellList, card: SpellCard): SpellCard | null {
  const spell = mini.spells[0];
  return spell ? ({ ...card, ...spell, kind: 'spell', id: card.id } as SpellCard) : null;
}

/** The spells of a card index as a Spell List file, so spell links can point at a card index (see spell-list/useSpellLookup.ts). */
export function asSpellList(file: CardIndex): SpellList {
  return { type: 'spellList', version: 1, name: file.name, spells: cardsOf(file, 'spell') };
}

/** The tables of a card index as a Random Tables file, for helpers that look at the tables of a file. */
export function asTables(file: CardIndex): Tables {
  return { type: 'tables', version: 1, name: file.name, tables: cardsOf(file, 'table').map(tableOfCard) };
}

/** What a card is called: its name, or `fallback` while it has none. */
export function cardName(card: Card, fallback = 'Untitled card'): string {
  return card.name.trim() || fallback;
}
