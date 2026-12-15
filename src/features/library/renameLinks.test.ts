import { describe, expect, it } from 'vitest';
import { renameLibraryLinks } from './renameLinks';

const sheet = {
  type: 'statSheet',
  features: [
    { name: 'Rage', link: { library: 'Rage', sync: true } },
    { name: 'Other', link: { global: 'Rage' } },
  ],
  equipment: [{ name: 'Rage', link: { library: 'Rage' } }],
  spellcasting: { spells: [{ name: 'Rage', link: { library: 'Rage' } }] },
};

describe('renameLibraryLinks', () => {
  it('renames only the links of that kind and library', () => {
    const next = renameLibraryLinks(sheet, {
      noun: 'feature',
      scope: 'campaign',
      from: 'rage',
      to: 'Fury',
    }) as typeof sheet;
    expect(next.features[0].link).toEqual({ library: 'Fury', sync: true });
    expect(next.features[1].link).toEqual({ global: 'Rage' });
    expect(next.equipment[0].link).toEqual({ library: 'Rage' });
    expect(next.spellcasting.spells[0].link).toEqual({ library: 'Rage' });
  });
  it('follows the global library and the cards of a card index', () => {
    const index = {
      type: 'cardIndex',
      cards: [
        { kind: 'item', name: 'Rope', link: { global: 'Rope' } },
        { kind: 'spell', name: 'Rope', link: { global: 'Rope' } },
      ],
    };
    const next = renameLibraryLinks(index, {
      noun: 'item',
      scope: 'global',
      from: 'Rope',
      to: 'Hemp rope',
    }) as typeof index;
    expect(next.cards[0].link).toEqual({ global: 'Hemp rope' });
    expect(next.cards[1].link).toEqual({ global: 'Rope' });
  });
  it('returns null when nothing links to the entry', () => {
    expect(renameLibraryLinks(sheet, { noun: 'spell', scope: 'global', from: 'Rage', to: 'x' })).toBeNull();
    expect(renameLibraryLinks(sheet, { noun: 'table', scope: 'campaign', from: 'Rage', to: 'x' })).toBeNull();
  });
});

describe('renaming a library entry', () => {
  it('is announced by the store so the links can follow', async () => {
    const { useFeatureLibrary } = await import('./featureLibrary');
    const { onLibraryRename } = await import('./libraryStore');
    const seen: unknown[] = [];
    const off = onLibraryRename((r) => seen.push(r));
    await useFeatureLibrary.getState().save('global', { name: 'Rage', description: '' } as never);
    await useFeatureLibrary.getState().update('global', 'Rage', { name: 'Fury', description: '' } as never);
    off();
    expect(seen).toEqual([{ noun: 'feature', scope: 'global', from: 'Rage', to: 'Fury' }]);
  });
});
