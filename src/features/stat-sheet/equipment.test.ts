import { describe, expect, it } from 'vitest';
import { isPack, unpackItem } from './equipment';
import type { EquipmentItem } from '../../types/statSheet';

const explorers: EquipmentItem = {
  name: "Explorer's Pack",
  quantity: 1,
  notes: 'Backpack, Torch ×10',
  contents: [
    { name: 'Backpack', quantity: 1 },
    { name: 'Torch', quantity: 10 },
  ],
};

describe('unpacking equipment packs', () => {
  it('replaces the pack with its contents and a pouch, in its place', () => {
    const items = [{ name: 'Rope', quantity: 1 }, explorers, { name: 'Shield', quantity: 1 }];
    expect(unpackItem(items, 1)).toEqual([
      { name: 'Rope', quantity: 1 },
      { name: 'Backpack', quantity: 1 },
      { name: 'Torch', quantity: 10 },
      { name: 'Pouch', quantity: 1 },
      { name: 'Shield', quantity: 1 },
    ]);
  });

  it('adds to items the sheet already has, and keeps one pack less of several', () => {
    const items = [
      { name: 'torch', quantity: 2, notes: 'oiled' },
      { ...explorers, quantity: 2 },
    ];
    expect(unpackItem(items, 1)).toEqual([
      { name: 'torch', quantity: 12, notes: 'oiled' },
      { ...explorers, quantity: 1 },
      { name: 'Backpack', quantity: 1 },
      { name: 'Pouch', quantity: 1 },
    ]);
  });

  it('takes contents looked up elsewhere and adds no second pouch', () => {
    const items = [{ name: "Explorer's pack", quantity: 1 }];
    expect(unpackItem(items, 0, [{ name: 'Pouch', quantity: 1 }])).toEqual([{ name: 'Pouch', quantity: 1 }]);
    expect(unpackItem(items, 0)).toEqual(items);
  });

  it('knows which items are packs', () => {
    expect(isPack(explorers)).toBe(true);
    expect(isPack({ name: "Dungeoneer's pack " })).toBe(true);
    expect(isPack({ name: 'Backpack' })).toBe(false);
  });
});
