import { beforeEach, describe, expect, it } from 'vitest';
import { globalLink, libraryLink, listLink, makeLookup } from './spellLinks';
import { describeSource, nameEditable, sourceOf, writeSource } from './spellSource';
import { useSpellLibrary } from '../library/spellLibrary';
import { newSpellList } from '../../types/spellList';

beforeEach(() => {
  useSpellLibrary.setState({ campaign: [], global: [{ name: 'Shield', level: 1, description: 'Old' }], error: null });
});

describe('spell source', () => {
  const list = { ...newSpellList('L'), spells: [{ id: 'g', name: 'G', level: 1, link: globalLink('Shield', true) }] };
  const lookup = makeLookup({ 'l.json': list }, [{ name: 'Camp', level: 1 }], [{ name: 'Shield', level: 1 }]);

  it('finds the end of a chain of synced links', () => {
    expect(sourceOf({ link: globalLink('Shield') }, lookup)).toEqual({
      kind: 'library',
      scope: 'global',
      name: 'Shield',
    });
    expect(sourceOf({ link: libraryLink('Camp') }, lookup)).toEqual({
      kind: 'library',
      scope: 'campaign',
      name: 'Camp',
    });
    expect(sourceOf({ link: listLink('l.json', 'g') }, lookup)).toEqual({
      kind: 'library',
      scope: 'global',
      name: 'Shield',
    });
  });

  it('has no source for unsynced or missing links', () => {
    expect(sourceOf({ link: globalLink('Shield', false) }, lookup)).toBeUndefined();
    expect(sourceOf({ link: globalLink('Gone') }, lookup)).toBeUndefined();
    expect(sourceOf({}, lookup)).toBeUndefined();
  });

  it('describes sources and only renames list spells', () => {
    expect(describeSource({ kind: 'library', scope: 'global', name: 'x' })).toBe('the global library');
    expect(nameEditable({ kind: 'library', scope: 'global', name: 'x' })).toBe(false);
    expect(nameEditable({ kind: 'list', file: 'a.json', id: 'x' })).toBe(true);
  });

  it('writes a change into the global library but keeps its name', async () => {
    await writeSource({ kind: 'library', scope: 'global', name: 'Shield' }, { name: 'Renamed', description: 'New' });
    expect(useSpellLibrary.getState().global).toEqual([{ name: 'Shield', level: 1, description: 'New' }]);
  });
});
