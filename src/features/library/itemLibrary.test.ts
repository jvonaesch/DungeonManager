import { beforeEach, describe, expect, it } from 'vitest';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import {
  ITEM_LIBRARY_FILE,
  parseItemLibrary,
  searchItems,
  serializeItemLibrary,
  toLibraryItem,
  upsertItem,
  useItemLibrary,
} from './itemLibrary';

let fs: MemoryFs;

beforeEach(async () => {
  localStorage.clear();
  useItemLibrary.setState({ campaign: [], global: [], error: null });
  fs = new MemoryFs('Test', {});
  await useCampaign.getState().openFs(fs, 'folder');
  await useItemLibrary.getState().load();
});

describe('item library helpers', () => {
  it('keeps no quantity and drops empty fields', () => {
    expect(toLibraryItem({ name: ' Torch ', notes: ' ', quantity: 3 } as never)).toEqual({ name: 'Torch' });
    expect(toLibraryItem({ name: 'Pack', notes: 'Heavy', contents: [{ name: 'Rope', quantity: 1 }] })).toEqual({
      name: 'Pack',
      notes: 'Heavy',
      contents: [{ name: 'Rope', quantity: 1 }],
    });
  });

  it('replaces items with the same name, sorts and searches by name, notes and contents', () => {
    const list = upsertItem(upsertItem([], { name: 'Torch', notes: 'Burns an hour' }), { name: 'Backpack' });
    expect(list.map((i) => i.name)).toEqual(['Backpack', 'Torch']);
    expect(searchItems(list, 'hour').map((i) => i.name)).toEqual(['Torch']);
    expect(upsertItem(list, { name: 'torch' })).toHaveLength(2);
  });

  it('writes and reads the library file without quantities', () => {
    const text = serializeItemLibrary([{ name: 'Torch', notes: 'Burns an hour', quantity: 2 } as never]);
    expect(text).not.toContain('quantity');
    expect(parseItemLibrary(text)).toEqual([{ name: 'Torch', notes: 'Burns an hour' }]);
  });
});

describe('item library store', () => {
  it('saves to the campaign file and to the global library', async () => {
    const store = useItemLibrary.getState();
    expect(await store.save('campaign', { name: 'Torch' })).toBe(true);
    expect(await store.save('global', { name: 'Rope' })).toBe(true);
    expect((await fs.readText(ITEM_LIBRARY_FILE)).text).toContain('Torch');
    expect(useItemLibrary.getState().global.map((i) => i.name)).toEqual(['Rope']);
  });
});
