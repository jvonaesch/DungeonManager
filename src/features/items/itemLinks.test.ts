import { describe, expect, it } from 'vitest';
import { newCardIndex, type CardIndex } from '../../types/cardIndex';
import type { EquipmentItem } from '../../types/statSheet';
import { newItemFile, type ItemFile } from '../../types/item';
import {
  cardLink,
  itemFileLink,
  linkedItemFiles,
  globalItemLink,
  libraryItemLink,
  linkedSheetItem,
  makeItemLookup,
  resolveItem,
  setItemSync,
  unlinkItem,
} from './itemLinks';

const index: CardIndex = {
  ...newCardIndex('Loot'),
  cards: [
    { kind: 'item', id: 'i1', name: 'Rope', notes: '50 feet' },
    { kind: 'item', id: 'i2', name: 'Torch', link: libraryItemLink('Torch (library)') },
  ],
};
const lookup = makeItemLookup(
  { 'loot.json': index },
  [{ name: 'Torch (library)', notes: 'Library text' }],
  [{ name: 'Lantern', notes: 'Global text' }],
);

describe('fallback to the library', () => {
  const link = { ...cardLink('loot.json', 'gone', true, { global: 'Lantern' }) };

  it('remembers the library entry of the source next to the file', () => {
    expect(cardLink('loot.json', 'i2', true, libraryItemLink('Torch (library)'))).toEqual({
      file: 'loot.json',
      item: 'i2',
      library: 'Torch (library)',
      sync: true,
    });
    expect(itemFileLink('rope.json', true, { global: 'Rope' })).toEqual({
      file: 'rope.json',
      global: 'Rope',
      sync: true,
    });
  });

  it('follows the file while it exists', () => {
    const item: EquipmentItem = { name: 'Old', link: cardLink('loot.json', 'i1', true, { global: 'Lantern' }) };
    expect(resolveItem(item, lookup)).toMatchObject({ name: 'Rope' });
  });

  it('shows the library entry when the card is gone', () => {
    expect(resolveItem({ name: 'Old', link }, lookup)).toMatchObject({ name: 'Lantern', notes: 'Global text' });
  });

  it('is gone without a library entry to fall back to', () => {
    const item: EquipmentItem = { name: 'Old', link: cardLink('loot.json', 'gone') };
    expect(resolveItem(item, lookup)).toBe(item);
  });
});

describe('resolveItem', () => {
  it('keeps an item that is not synced, even with a link', () => {
    const item: EquipmentItem = { name: 'Mine', link: cardLink('loot.json', 'i1', false) };
    expect(resolveItem(item, lookup)).toBe(item);
  });

  it('takes the content of the source but keeps its own quantity', () => {
    const item: EquipmentItem = { name: 'Old', quantity: 3, notes: 'x', link: cardLink('loot.json', 'i1') };
    expect(resolveItem(item, lookup)).toMatchObject({ name: 'Rope', notes: '50 feet', quantity: 3 });
  });

  it('follows the hierarchy: sheet, card index, library', () => {
    const item: EquipmentItem = { name: 'x', quantity: 2, link: cardLink('loot.json', 'i2') };
    expect(resolveItem(item, lookup)).toMatchObject({ name: 'Torch (library)', notes: 'Library text', quantity: 2 });
  });

  it('links to the global library and keeps the copy when the source is missing', () => {
    const global: EquipmentItem = { name: 'x', link: globalItemLink('lantern') };
    expect(resolveItem(global, lookup).notes).toBe('Global text');
    const gone: EquipmentItem = { name: 'Own', link: cardLink('gone.json', 'i1') };
    expect(resolveItem(gone, lookup)).toBe(gone);
  });

  it('drops fields the source does not have', () => {
    const bare = makeItemLookup({ 'loot.json': { ...index, cards: [{ kind: 'item', id: 'i2', name: 'Bare' }] } }, []);
    const item: EquipmentItem = { name: 'x', notes: 'old', link: cardLink('loot.json', 'i2') };
    expect(resolveItem(item, bare).notes).toBeUndefined();
  });
});

describe('switching and unlinking', () => {
  it('switching sync off bakes the shown content, on takes the source again', () => {
    const item: EquipmentItem = { name: 'Old', link: cardLink('loot.json', 'i1') };
    const off = setItemSync(item, false, lookup);
    expect(off).toMatchObject({ name: 'Rope', link: { file: 'loot.json', item: 'i1' } });
    expect(off.link?.sync).toBeUndefined();
    expect(setItemSync({ ...off, name: 'Changed' }, true, lookup).name).toBe('Rope');
  });

  it('unlinking keeps the shown content', () => {
    const item: EquipmentItem = { name: 'Old', quantity: 4, link: cardLink('loot.json', 'i1') };
    const free = unlinkItem(item, lookup);
    expect(free).toEqual({ name: 'Rope', notes: '50 feet', quantity: 4 });
  });
});

describe('linkedSheetItem', () => {
  it('makes an item with the content, the link and a quantity of one', () => {
    expect(linkedSheetItem(index.cards[0] as never, cardLink('loot.json', 'i1'))).toEqual({
      name: 'Rope',
      notes: '50 feet',
      quantity: 1,
      link: { file: 'loot.json', item: 'i1', sync: true },
    });
  });
});

describe('item files', () => {
  const rope: ItemFile = { ...newItemFile('Rope'), notes: 'Hempen, 50 ft' };
  const chained: ItemFile = { ...newItemFile('Lamp'), link: globalItemLink('Lantern') };
  const withFiles = makeItemLookup(
    { 'loot.json': index, 'items/rope.json': rope, 'items/lamp.json': chained },
    [],
    [{ name: 'Lantern', notes: 'Global text' }],
  );

  it('are followed by a link to the file, keeping the quantity', () => {
    const item: EquipmentItem = { name: 'Old', quantity: 4, link: itemFileLink('items/rope.json') };
    expect(resolveItem(item, withFiles)).toMatchObject({ name: 'Rope', notes: 'Hempen, 50 ft', quantity: 4 });
  });

  it('follow the hierarchy on: sheet, item file, global library', () => {
    const item: EquipmentItem = { name: 'x', quantity: 1, link: itemFileLink('items/lamp.json') };
    expect(resolveItem(item, withFiles)).toMatchObject({ name: 'Lantern', notes: 'Global text' });
  });

  it('are not found in a card index path, and a card index is not an item file', () => {
    const item: EquipmentItem = { name: 'Keep', link: itemFileLink('loot.json') };
    expect(resolveItem(item, withFiles)).toBe(item);
    expect(resolveItem({ name: 'Keep', link: itemFileLink('missing.json') }, withFiles).name).toBe('Keep');
  });

  it('decouple keeps what is shown and lists the files a link points at', () => {
    const item: EquipmentItem = { name: 'Old', link: itemFileLink('items/rope.json') };
    expect(unlinkItem(item, withFiles)).toEqual({ name: 'Rope', notes: 'Hempen, 50 ft' });
    expect(linkedItemFiles([item, { name: 'c', link: cardLink('loot.json', 'i1') }])).toEqual([
      'items/rope.json',
      'loot.json',
    ]);
  });

  it('make a sheet item that links to the file', () => {
    expect(linkedSheetItem(rope, itemFileLink('items/rope.json'), 2)).toEqual({
      name: 'Rope',
      quantity: 2,
      notes: 'Hempen, 50 ft',
      link: { file: 'items/rope.json', sync: true },
    });
  });
});
