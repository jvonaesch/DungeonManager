import { describe, expect, it, vi } from 'vitest';
import { itemFileEntries } from './itemLinkMenu';

describe('itemFileEntries', () => {
  it('offers to link an unlinked item to the item file with its name', () => {
    const apply = vi.fn();
    const entries = itemFileEntries({ name: 'Rope' }, 'items/Rope.json', apply);
    expect(entries).toHaveLength(1);
    const entry = entries[0];
    if (entry === 'separator' || !('onSelect' in entry)) throw new Error('expected an entry');
    expect(entry.label).toContain('Rope');
    entry.onSelect();
    expect(apply).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Rope', link: { file: 'items/Rope.json', sync: true } }),
    );
  });

  it('offers nothing without a file or for a linked item', () => {
    expect(itemFileEntries({ name: 'Rope' }, undefined, vi.fn())).toEqual([]);
    expect(itemFileEntries({ name: 'Rope', link: { global: 'Rope' } }, 'Rope.json', vi.fn())).toEqual([]);
  });
});
