import { beforeEach, describe, expect, it } from 'vitest';
import {
  findLibraryEntry,
  libraryFallback,
  libraryHitOf,
  libraryLinkLabel,
  libraryTargetFor,
  librarySuggestions,
  parseLibraryTarget,
  resolveLibraryTarget,
} from './libraryRef';
import { useSpellLibrary } from './spellLibrary';
import { useItemLibrary } from './itemLibrary';
import { useTableLibrary } from './tableLibrary';

beforeEach(() => {
  useSpellLibrary.setState({ global: [], campaign: [{ name: 'Goblin Gamble', level: 1 }] });
  useItemLibrary.setState({ global: [{ name: 'Goblin Gamble' }, { name: 'Rope' }], campaign: [] });
  useTableLibrary.setState({ global: [], campaign: [{ name: 'Loot', rows: [{ text: 'Coin' }] }] });
});

describe('parseLibraryTarget', () => {
  it('reads a name, with an optional kind before a slash', () => {
    expect(parseLibraryTarget('library:Fireball')).toEqual({ name: 'Fireball' });
    expect(parseLibraryTarget(' Library: spell/Fireball ')).toEqual({ kind: 'spells', name: 'Fireball' });
    expect(parseLibraryTarget('library:stat sheet/Goblin')).toEqual({ kind: 'sheets', name: 'Goblin' });
  });

  it('keeps a slash that is part of the name', () => {
    expect(parseLibraryTarget('library:Cure/Heal')).toEqual({ name: 'Cure/Heal' });
  });

  it('is null for other targets and empty names', () => {
    expect(parseLibraryTarget('Goblin')).toBeNull();
    expect(parseLibraryTarget('library:')).toBeNull();
    expect(parseLibraryTarget('library:item/')).toBeNull();
  });
});

describe('findLibraryEntry', () => {
  it('finds the entry of any kind, ignoring letter case', () => {
    expect(resolveLibraryTarget('library:rope')).toEqual({ kind: 'items', scope: 'global', name: 'Rope' });
    expect(resolveLibraryTarget('library:Loot')).toEqual({ kind: 'tables', scope: 'campaign', name: 'Loot' });
  });

  it('prefers the campaign library over the global one', () => {
    useItemLibrary.setState({ global: [{ name: 'Rope' }], campaign: [{ name: 'Rope' }] });
    expect(resolveLibraryTarget('library:item/Rope')).toMatchObject({ scope: 'campaign' });
  });

  it('uses the kind to pick between entries of the same name', () => {
    expect(findLibraryEntry({ name: 'Goblin Gamble' })).toMatchObject({ kind: 'spells' });
    expect(findLibraryEntry({ kind: 'items', name: 'Goblin Gamble' })).toMatchObject({ kind: 'items' });
  });

  it('is null when there is no such entry', () => {
    expect(resolveLibraryTarget('library:Nothing')).toBeNull();
    expect(resolveLibraryTarget('library:table/Rope')).toBeNull();
  });
});

describe('library link helpers', () => {
  it('writes link text that resolves to the entry', () => {
    const text = libraryTargetFor('items', 'Rope');
    expect(text).toBe('library:item/Rope');
    expect(resolveLibraryTarget(text)).toMatchObject({ name: 'Rope' });
  });

  it('names the library entry of a link, the campaign library first', () => {
    expect(libraryHitOf({ global: 'A', library: 'B' }, 'spells')).toEqual({
      kind: 'spells',
      scope: 'campaign',
      name: 'B',
    });
    expect(libraryHitOf({ library: 'B' }, 'items')).toEqual({ kind: 'items', scope: 'campaign', name: 'B' });
    expect(libraryHitOf({}, 'items')).toBeNull();
  });

  it('keeps only the library of an origin as fallback', () => {
    expect(libraryFallback({ global: 'A', library: 'B' })).toEqual({ library: 'B' });
    expect(libraryFallback({ library: 'B' })).toEqual({ library: 'B' });
    expect(libraryFallback(undefined)).toEqual({});
  });

  it('lists the entries for autocomplete, leaving out names that cannot be written in a link', () => {
    useItemLibrary.setState({ global: [{ name: 'Rope' }, { name: 'A|B' }], campaign: [] });
    const inserts = librarySuggestions().map((s) => s.insert);
    expect(inserts).toContain('library:item/Rope');
    expect(inserts).toContain('library:spell/Goblin Gamble');
    expect(inserts.some((i) => i.includes('A|B'))).toBe(false);
  });
});

describe('libraryLinkLabel', () => {
  it('shows only the entry name', () => {
    expect(libraryLinkLabel('library:spell/Water Walk')).toBe('Water Walk');
    expect(libraryLinkLabel('library:Rope')).toBe('Rope');
    expect(libraryLinkLabel('Note')).toBe('Note');
  });
});
