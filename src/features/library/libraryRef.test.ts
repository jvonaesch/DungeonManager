import { beforeEach, describe, expect, it } from 'vitest';
import {
  findLibraryEntry,
  isLibraryRef,
  libraryFallback,
  libraryRefText,
  librarySuggestions,
  libraryTargetKnown,
  parseLibraryRef,
} from './libraryRef';
import { useItemLibrary } from './itemLibrary';
import { useSpellLibrary } from './spellLibrary';

beforeEach(() => {
  useSpellLibrary.setState({ campaign: [{ name: 'Goblin Gamble', level: 1 }], global: [] });
  useItemLibrary.setState({ campaign: [{ name: 'Rope' }], global: [{ name: 'Rope', notes: 'global' }] });
});

describe('library references', () => {
  it('reads library:kind/Name and library:Name, case and spaces forgiving', () => {
    expect(parseLibraryRef('library:spell/Goblin Gamble')).toEqual({ kind: 'spells', name: 'Goblin Gamble' });
    expect(parseLibraryRef(' Library:Items/Rope ')).toEqual({ kind: 'items', name: 'Rope' });
    expect(parseLibraryRef('library:Goblin%20Gamble')).toEqual({ name: 'Goblin Gamble' });
    expect(parseLibraryRef('library:Rope/Coil')).toEqual({ name: 'Rope/Coil' });
    expect(parseLibraryRef('library:spell/')).toBeNull();
    expect(parseLibraryRef('Goblin')).toBeNull();
    expect(isLibraryRef('library:x')).toBe(true);
    expect(isLibraryRef('libraryx')).toBe(false);
  });

  it('writes what it reads', () => {
    expect(parseLibraryRef(libraryRefText('tables', ' Loot '))).toEqual({ kind: 'tables', name: 'Loot' });
  });

  it('finds an entry in any kind or the named one, the global library first', () => {
    expect(findLibraryEntry({ name: 'goblin gamble' })).toEqual({
      kind: 'spells',
      scope: 'campaign',
      name: 'Goblin Gamble',
    });
    expect(findLibraryEntry({ kind: 'items', name: 'ROPE' })).toMatchObject({ kind: 'items', scope: 'global' });
    expect(findLibraryEntry({ kind: 'features', name: 'Goblin Gamble' })).toBeNull();
  });

  it('lets a library entry stand in for a missing file of the same name', () => {
    expect(libraryFallback('Goblin Gamble')?.kind).toBe('spells');
    expect(libraryFallback('Nothing')).toBeNull();
    expect(libraryTargetKnown('Goblin Gamble')).toBe(true);
    expect(libraryTargetKnown('library:spell/Goblin Gamble')).toBe(true);
    expect(libraryTargetKnown('library:spell/Nope')).toBe(false);
  });

  it('lists the entries for the [[ completion, a name in both libraries once', () => {
    expect(librarySuggestions().map((s) => s.insert)).toEqual(['library:spell/Goblin Gamble', 'library:item/Rope']);
  });
});
