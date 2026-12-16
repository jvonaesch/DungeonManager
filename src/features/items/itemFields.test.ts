import { describe, expect, it } from 'vitest';
import { itemStatRows, itemStats, rarityInText, rarityOf } from './itemFields';
import { linkedSheetItem, makeItemLookup, resolveItem, syncedLibraryOf } from './itemLinks';
import { itemLinkEntries } from './itemLinkMenu';
import { toLibraryItem } from '../library/itemLibrary';

describe('item fields', () => {
  it('recognises rarities in any spelling', () => {
    expect(rarityOf({ rarity: 'Very Rare' })).toBe('very rare');
    expect(rarityOf({ rarity: 'very-rare' })).toBe('very rare');
    expect(rarityOf({ rarity: 'mythic' })).toBeUndefined();
    expect(rarityInText('Ring, very rare (requires attunement)')).toBe('very rare');
    expect(rarityInText('Wondrous item, uncommon')).toBe('uncommon');
    expect(rarityInText('Rope')).toBeUndefined();
  });

  it('drops empty fields and tags', () => {
    expect(itemStats({ damage: ' 1d8 ', cost: '  ', tags: [' ', 'martial weapon'] })).toEqual({
      damage: '1d8',
      tags: ['martial weapon'],
    });
    expect(itemStatRows({ damage: '1d8 slashing', tags: ['martial'], rarity: 'rare' })).toEqual([
      ['Damage', '1d8 slashing'],
      ['Rarity', 'rare'],
      ['Tags', 'martial'],
    ]);
  });

  it('keeps the fields in the library and follows them through a synced link', () => {
    const entry = toLibraryItem({ name: 'Sword', damage: '1d8', rarity: 'rare', tags: ['martial'] });
    expect(entry).toEqual({ name: 'Sword', damage: '1d8', rarity: 'rare', tags: ['martial'] });
    const lookup = makeItemLookup({}, [entry]);
    const own = { name: 'Blade', quantity: 2, link: { library: 'Sword', sync: true } };
    expect(resolveItem(own, lookup)).toMatchObject({ name: 'Sword', damage: '1d8', rarity: 'rare', quantity: 2 });
    expect(linkedSheetItem(entry, { library: 'Sword', sync: true })).toMatchObject({
      damage: '1d8',
      tags: ['martial'],
    });
  });

  it('groups the link options in a submenu and leaves out the library it updates from', () => {
    const lookup = makeItemLookup({}, []);
    const entries = itemLinkEntries({ name: 'Rope', link: { library: 'Rope', sync: true } }, lookup, () => undefined);
    expect(entries).toHaveLength(1);
    const first = entries[0] as { label: string; submenu: { label: string }[] };
    expect(first.label).toBe('Linked to campaign library');
    // The source is named only when its name differs from the item's.
    const renamed = itemLinkEntries({ name: 'Cord', link: { library: 'Rope', sync: true } }, lookup, () => undefined);
    expect((renamed[0] as { label: string }).label).toBe('Linked to campaign library (Rope)');
    expect(first.submenu.map((e) => e.label)).toEqual([
      'Updates from the campaign library',
      'Open library entry',
      'Unlink',
    ]);
    expect(syncedLibraryOf({ link: { library: 'Rope', sync: true } })).toBe('campaign');
    expect(syncedLibraryOf({ link: { global: 'Rope', sync: true } })).toBe('global');
    expect(syncedLibraryOf({ link: { library: 'Rope' } })).toBeUndefined();
    expect(syncedLibraryOf({})).toBeUndefined();
  });
});
