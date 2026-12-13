import { describe, expect, it } from 'vitest';
import {
  anchorsOf,
  cardNames,
  findCard,
  findSpell,
  parseCardIndex,
  listRenames,
  parseSpellList,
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

describe('spell list anchors', () => {
  const file = (name: string) =>
    JSON.stringify({ type: 'spellList', version: 1, name: 'S', spells: [{ id: 's1', name, level: 1 }] });

  it('offers the spell names after the #', () => {
    expect(anchorsOf('Spells.json', file('Shield'))).toEqual(['Shield']);
  });

  it('finds a spell by name, ignoring letter case', () => {
    const parsed = parseSpellList(file('Shield'))!;
    expect(findSpell(parsed, 'shield')?.id).toBe('s1');
    expect(findSpell(parsed, 'Nothing')).toBeNull();
  });

  it('sees a renamed spell', () => {
    expect(renamedAnchors('Spells.json', file('Shield'), file('Absorb'))).toEqual([['Shield', 'Absorb']]);
  });
});

describe('card index anchors', () => {
  const file = (...cards: [string, string, string][]) =>
    JSON.stringify({
      type: 'cardIndex',
      version: 1,
      name: 'C',
      cards: cards.map(([kind, id, name]) => ({
        kind,
        id,
        name,
        ...(kind === 'table' ? { rows: [] } : {}),
        ...(kind === 'spell' ? { level: 1 } : {}),
        ...(kind === 'feature' ? { description: '' } : {}),
      })),
    });

  it('offers the names of cards of every kind after the #', () => {
    expect(
      anchorsOf('Cards.json', file(['feature', 'a', 'Rage'], ['table', 'b', 'Loot'], ['spell', 'c', 'Shield'])),
    ).toEqual(['Rage', 'Loot', 'Shield']);
    expect(cardNames(file(['item', 'a', 'Rope'], ['item', 'b', 'Rope']))).toEqual(['Rope']);
  });

  it('finds a card by name, ignoring letter case', () => {
    const parsed = parseCardIndex(file(['feature', 'a', 'Rage']))!;
    expect(findCard(parsed, 'rage')?.id).toBe('a');
    expect(findCard(parsed, 'Nothing')).toBeNull();
  });

  it('sees a renamed card', () => {
    expect(renamedAnchors('Cards.json', file(['item', 'a', 'Rope']), file(['item', 'a', 'Hemp rope']))).toEqual([
      ['Rope', 'Hemp rope'],
    ]);
  });
});
