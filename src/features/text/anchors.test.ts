import { describe, expect, it } from 'vitest';
import {
  anchorsOf,
  findSpellTarget,
  listRenames,
  parseSpellLists,
  renameAnchorLinks,
  renamedAnchors,
  tableNames,
} from './anchors';

const tables = (...names: [string, string][]) =>
  JSON.stringify({
    type: 'tables',
    version: 1,
    name: 'Loot',
    tables: names.map(([id, name]) => ({ id, name, rows: [] })),
  });

describe('listRenames', () => {
  it('finds one renamed entry between unchanged ones', () => {
    expect(listRenames(['A', 'B', 'C'], ['A', 'Bee', 'C'])).toEqual([['B', 'Bee']]);
    expect(listRenames(['A', 'B'], ['A', 'B'])).toEqual([]);
  });

  it('ignores added and removed entries and names that still exist', () => {
    expect(listRenames(['A'], ['A', 'B'])).toEqual([]);
    expect(listRenames(['A', 'B'], ['A'])).toEqual([]);
    expect(listRenames(['A', 'B'], ['B', 'A'])).toEqual([]);
  });
});

describe('renamedAnchors', () => {
  it('reads headings of texts and table names (by id) of tables files', () => {
    expect(renamedAnchors('a.md', '# One\n\n## Two', '# One\n\n## Deux')).toEqual([['Two', 'Deux']]);
    expect(
      renamedAnchors('t.json', tables(['1', 'Hoard'], ['2', 'Junk']), tables(['1', 'Treasure'], ['2', 'Junk'])),
    ).toEqual([['Hoard', 'Treasure']]);
    expect(renamedAnchors('t.json', tables(['1', 'Hoard']), tables(['2', 'Other']))).toEqual([]);
    expect(renamedAnchors('x.png', 'a', 'b')).toEqual([]);
  });

  it('lists the names of the tables', () => {
    expect(tableNames(tables(['1', 'A'], ['2', 'A'], ['3', 'B']))).toEqual(['A', 'B']);
    expect(tableNames('nope')).toEqual([]);
  });
});

describe('renameAnchorLinks', () => {
  const files = ['Index.md', 'notes/Goblin.md', 'tables/Loot.json', 'Other.md'];
  const change = (notePath: string, target: string) => ({ notePath, files, target, from: 'Old name', to: 'New name' });

  it('rewrites wiki links, embeds, aliases and links in the note itself', () => {
    const text = 'a [[Goblin#Old name]] b ![[Loot#old name|shown]] c [[Other#Old name]] d [[#Old name]]';
    expect(renameAnchorLinks(text, change('Index.md', 'notes/Goblin.md'))).toBe(
      'a [[Goblin#New name]] b ![[Loot#old name|shown]] c [[Other#Old name]] d [[#Old name]]',
    );
    expect(renameAnchorLinks(text, change('Index.md', 'tables/Loot.json'))).toContain('![[Loot#New name|shown]]');
    expect(renameAnchorLinks('[[#Old name]]', change('Other.md', 'Other.md'))).toBe('[[#New name]]');
  });

  it('rewrites markdown links with a fragment', () => {
    expect(
      renameAnchorLinks(
        '[x](notes/Goblin.md#old-name) [y](notes/Goblin#Old%20name)',
        change('Index.md', 'notes/Goblin.md'),
      ),
    ).toBe('[x](notes/Goblin.md#New%20name) [y](notes/Goblin#New%20name)');
  });

  it('returns null when nothing changes or the new name cannot be linked', () => {
    expect(renameAnchorLinks('[[Goblin#Else]]', change('Index.md', 'notes/Goblin.md'))).toBeNull();
    expect(
      renameAnchorLinks('[[Goblin#Old name]]', { ...change('Index.md', 'notes/Goblin.md'), to: 'a|b' }),
    ).toBeNull();
  });
});

describe('spell lists anchors', () => {
  const file = (names: [string, string]) =>
    JSON.stringify({
      type: 'spellLists',
      version: 1,
      name: 'S',
      lists: [{ id: 'a', name: names[0], spells: [{ id: 's1', name: names[1], level: 1 }] }],
    });

  it('offers the names of lists and spells after the #', () => {
    expect(anchorsOf('Spells.json', file(['Wizard', 'Shield']))).toEqual(['Wizard', 'Shield']);
  });

  it('finds a list or a spell by name, ignoring letter case', () => {
    const parsed = parseSpellLists(file(['Wizard', 'Shield']))!;
    expect(findSpellTarget(parsed, 'wizard')?.spell).toBeUndefined();
    expect(findSpellTarget(parsed, 'shield')?.spell?.id).toBe('s1');
    expect(findSpellTarget(parsed, 'Nothing')).toBeNull();
  });

  it('sees a renamed list or spell', () => {
    expect(renamedAnchors('Spells.json', file(['Wizard', 'Shield']), file(['Mage', 'Shield']))).toEqual([
      ['Wizard', 'Mage'],
    ]);
    expect(renamedAnchors('Spells.json', file(['Wizard', 'Shield']), file(['Wizard', 'Absorb']))).toEqual([
      ['Shield', 'Absorb'],
    ]);
  });
});
