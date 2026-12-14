import { describe, expect, it } from 'vitest';
import { addMissingEntries } from './example';

const bundled = JSON.stringify({ version: 1, items: [{ name: 'Lucky Tooth' }, { name: 'Crude Map Scrap' }] });

describe('addMissingEntries', () => {
  it('adds the bundled entries a stored library lacks and keeps the others', () => {
    const next = JSON.parse(
      addMissingEntries(
        JSON.stringify({ version: 1, items: [{ name: 'lucky tooth', notes: 'mine' }, { name: 'Own' }] }),
        bundled,
      )!,
    );
    expect(next.items.map((i: { name: string }) => i.name)).toEqual(['lucky tooth', 'Own', 'Crude Map Scrap']);
    expect(next.items[0].notes).toBe('mine');
  });
  it('changes nothing when every entry is there, or the stored text is not JSON', () => {
    expect(addMissingEntries(bundled, bundled)).toBeNull();
    expect(addMissingEntries('nope', bundled)).toBeNull();
  });
});
