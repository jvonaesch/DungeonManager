import { describe, expect, it } from 'vitest';
import {
  classifyHref,
  newNotePath,
  normalizeSegments,
  resolvePathTarget,
  resolveWikiTarget,
  wikiSuggestions,
} from './links';

const files = [
  'notes/Goblin.md',
  'creatures/Goblin.json',
  'creatures/Wolf.json',
  'world/Waterdeep.md',
  'archive/Waterdeep.md',
  'maps/Map One.png',
  'Index.md',
];

describe('resolveWikiTarget', () => {
  it('finds files by name anywhere, ignoring case, preferring notes over data files', () => {
    expect(resolveWikiTarget('goblin', files, 'Index.md')).toBe('notes/Goblin.md');
    expect(resolveWikiTarget('Wolf', files, 'Index.md')).toBe('creatures/Wolf.json');
    expect(resolveWikiTarget('Map One.png', files, 'Index.md')).toBe('maps/Map One.png');
  });

  it('takes an extension or a path ending to pick one', () => {
    expect(resolveWikiTarget('Goblin.json', files, 'Index.md')).toBe('creatures/Goblin.json');
    expect(resolveWikiTarget('creatures/Goblin', files, 'Index.md')).toBe('creatures/Goblin.json');
    expect(resolveWikiTarget('world/waterdeep', files, 'Index.md')).toBe('world/Waterdeep.md');
  });

  it('prefers a file next to the text, then the shortest, alphabetical path', () => {
    expect(resolveWikiTarget('Waterdeep', files, 'archive/Old.md')).toBe('archive/Waterdeep.md');
    expect(resolveWikiTarget('Waterdeep', files, 'Index.md')).toBe('archive/Waterdeep.md');
  });

  it('returns null for unknown names', () => {
    expect(resolveWikiTarget('Dragon', files, 'Index.md')).toBeNull();
    expect(resolveWikiTarget('', files, 'Index.md')).toBeNull();
  });
});

describe('resolvePathTarget', () => {
  it('counts paths from the campaign folder, with or without .md, ignoring case', () => {
    expect(resolvePathTarget('creatures/wolf.json', files, 'notes/Goblin.md')).toBe('creatures/Wolf.json');
    expect(resolvePathTarget('world/Waterdeep', files, 'notes/Goblin.md')).toBe('world/Waterdeep.md');
    expect(resolvePathTarget('maps/Map%20One.png', files, 'notes/Goblin.md')).toBe('maps/Map One.png');
  });

  it('counts ./ and ../ paths from the folder of the text, and falls back to the other base', () => {
    expect(resolvePathTarget('../creatures/Wolf.json', files, 'notes/Goblin.md')).toBe('creatures/Wolf.json');
    expect(resolvePathTarget('./Goblin.md', files, 'notes/Other.md')).toBe('notes/Goblin.md');
    expect(resolvePathTarget('Goblin.md', files, 'notes/Other.md')).toBe('notes/Goblin.md');
    expect(resolvePathTarget('../../x.md', files, 'notes/Goblin.md')).toBeNull();
  });
});

describe('classifyHref (library)', () => {
  it('classifies library: hrefs and decodes percent-encoding', () => {
    expect(classifyHref('library:spell/Goblin%20Gamble')).toEqual({
      kind: 'library',
      target: 'library:spell/Goblin Gamble',
    });
    expect(classifyHref('Library:Rope')).toEqual({ kind: 'library', target: 'Library:Rope' });
  });
});

describe('classifyHref', () => {
  it('separates web, file, anchor and unsafe links', () => {
    expect(classifyHref('https://example.com')).toEqual({ kind: 'external', url: 'https://example.com' });
    expect(classifyHref('mailto:a@b.c').kind).toBe('external');
    expect(classifyHref('javascript:alert(1)').kind).toBe('unsafe');
    expect(classifyHref('data:text/html,x').kind).toBe('unsafe');
    expect(classifyHref('//evil.example').kind).toBe('unsafe');
    expect(classifyHref('#Tactics')).toEqual({ kind: 'anchor', heading: 'Tactics' });
    expect(classifyHref('notes/Goblin.md#Tactics')).toEqual({
      kind: 'file',
      path: 'notes/Goblin.md',
      heading: 'Tactics',
    });
  });
});

describe('paths', () => {
  it('normalizes segments and refuses to leave the campaign', () => {
    expect(normalizeSegments('a/./b/../c')).toBe('a/c');
    expect(normalizeSegments('../a')).toBeNull();
  });

  it('puts a new note next to the text unless the name has a folder', () => {
    expect(newNotePath('Dragon', 'notes/Goblin.md')).toBe('notes/Dragon.md');
    expect(newNotePath('lore/Dragon', 'notes/Goblin.md')).toBe('lore/Dragon.md');
    expect(newNotePath('Dragon', 'Index.md')).toBe('Dragon.md');
  });
});

describe('wikiSuggestions', () => {
  const all = [
    'Index.md',
    'notes/Goblin.md',
    'creatures/Goblin.json',
    'creatures/Wolf.json',
    'maps/town.png',
    'a/Same.md',
    'b/Same.md',
  ];

  it('lists notes first, then data files, then the rest', () => {
    expect(wikiSuggestions(all, 'Index.md').map((s) => s.path)).toEqual([
      'notes/Goblin.md',
      'Index.md',
      'a/Same.md',
      'b/Same.md',
      'creatures/Goblin.json',
      'creatures/Wolf.json',
      'maps/town.png',
    ]);
  });

  it('inserts a name that resolves back to the file it was picked for', () => {
    const suggestions = wikiSuggestions(all, 'Index.md');
    for (const s of suggestions) expect(resolveWikiTarget(s.insert, all, 'Index.md')).toBe(s.path);
    const by = Object.fromEntries(suggestions.map((s) => [s.path, s.insert]));
    expect(by['creatures/Wolf.json']).toBe('Wolf');
    expect(by['notes/Goblin.md']).toBe('Goblin');
    expect(by['creatures/Goblin.json']).toBe('creatures/Goblin');
    expect(by['maps/town.png']).toBe('town');
    expect(by['b/Same.md']).toBe('b/Same');
  });
});
