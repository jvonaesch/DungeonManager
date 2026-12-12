import { describe, expect, it } from 'vitest';
import { isPack, plainName, unpackItem } from './equipment';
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
  it('replaces the pack with its contents, in its place', () => {
    const items = [{ name: 'Rope', quantity: 1 }, explorers, { name: 'Shield', quantity: 1 }];
    expect(unpackItem(items, 1)).toEqual([
      { name: 'Rope', quantity: 1 },
      { name: 'Backpack', quantity: 1 },
      { name: 'Torch', quantity: 10 },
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
    ]);
  });

  it('takes contents looked up elsewhere, and keeps a pack without contents', () => {
    const items = [{ name: "Explorer's pack", quantity: 1 }];
    expect(unpackItem(items, 0, [{ name: 'Rope', quantity: 1 }])).toEqual([{ name: 'Rope', quantity: 1 }]);
    expect(unpackItem(items, 0)).toEqual(items);
  });

  it('knows which items are packs', () => {
    expect(isPack(explorers)).toBe(true);
    expect(isPack({ name: "Dungeoneer's pack " })).toBe(true);
    expect(isPack({ name: 'Backpack' })).toBe(false);
  });
});

describe('markdown in item names', () => {
  it('strips the markdown for lookups', () => {
    expect(plainName("**Explorer's** [pack](Packs.md)")).toBe("Explorer's pack");
    expect(plainName('[[Rope]]')).toBe('Rope');
  });

  it('still recognises a pack and merges equal items', () => {
    expect(isPack({ name: "[Explorer's pack](Packs.md)", quantity: 1 })).toBe(true);
    const items = [
      { name: '*Torch*', quantity: 2 },
      { ...explorers, quantity: 1 },
    ];
    expect(unpackItem(items, 1).find((i) => i.name === '*Torch*')?.quantity).toBe(12);
  });
});
