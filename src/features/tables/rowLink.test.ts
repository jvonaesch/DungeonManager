import { describe, expect, it } from 'vitest';
import {
  entryLabel,
  fileLinkText,
  isLinked,
  qualifyLink,
  relabel,
  resolveRowLink,
  rowLinkOf,
  sameFileTableText,
  wikiText,
} from './rowLink';

const files = ['tables/Loot.json', 'cards/Spells.json', 'notes/Goblin.md', 'a/Same.json', 'b/Same.json'];

describe('rowLinkOf', () => {
  it('reads an entry that is one link', () => {
    expect(rowLinkOf('[[Goblin]]')).toMatchObject({ wiki: true, target: 'Goblin', heading: '', label: 'Goblin' });
    expect(rowLinkOf('  [[Spells#Fireball|Fireball!]] ')).toMatchObject({
      target: 'Spells',
      heading: 'Fireball',
      label: 'Fireball!',
    });
    expect(rowLinkOf('[[#Other table]]')).toMatchObject({ target: '', heading: 'Other table' });
    expect(rowLinkOf('[the **goblin**](notes/Goblin.md)')).toMatchObject({
      wiki: false,
      target: 'notes/Goblin.md',
      label: 'the goblin',
    });
    expect(rowLinkOf('[x](<cards/Odd Spells.json#Magic missile>)')).toMatchObject({
      target: 'cards/Odd Spells.json',
      heading: 'Magic missile',
    });
    expect(rowLinkOf('[x](#Table)')).toMatchObject({ target: '', heading: 'Table' });
  });

  it('leaves everything that is more than one link to a file as plain text', () => {
    for (const text of [
      'Goblin',
      '',
      '[[]]',
      'see [[Goblin]]',
      '[[A]] [[B]]',
      '**[[A]]**',
      '[x](https://example.com)',
      '![[Loot]]',
    ])
      expect(rowLinkOf(text), text).toBeNull();
    expect(isLinked('[[Goblin]]')).toBe(true);
    expect(isLinked('a goblin')).toBe(false);
  });
});

describe('writing links', () => {
  it('writes the shortest wiki link, with a label where the link would show something else', () => {
    expect(wikiText('Goblin', '', 'Goblin')).toBe('[[Goblin]]');
    expect(wikiText('Goblin', '', 'the boss')).toBe('[[Goblin|the boss]]');
    expect(wikiText('Spells', 'Fireball', 'Fireball')).toBe('[[Spells#Fireball|Fireball]]');
    expect(wikiText('', 'Table', 'T')).toBe('[[#Table|T]]');
    // Brackets and bars of the label would break the link.
    expect(wikiText('Goblin', '', 'a [b] | c')).toBe('[[Goblin|a b c]]');
  });

  it('names a file by the shortest name that finds it, and falls back to a path link', () => {
    expect(fileLinkText('tables/Loot.json', '', 'Loot', files, 'x.json')).toBe('[[Loot]]');
    expect(fileLinkText('cards/Spells.json', 'Fireball', 'Fireball', files, 'x.json')).toBe(
      '[[Spells#Fireball|Fireball]]',
    );
    expect(fileLinkText('b/Same.json', '', 'Same', files, 'x.json')).toBe('[[b/Same|Same]]');
    expect(fileLinkText('notes/Goblin.md', '', 'a goblin', files, 'x.json')).toBe('[[Goblin|a goblin]]');
    // A heading that can't be written in a link is left out.
    expect(fileLinkText('cards/Spells.json', 'A # B', 'x', files, 'x.json')).toBe('[[Spells|x]]');
    expect(fileLinkText('odd/F[1].json', '', 'f', [...files, 'odd/F[1].json'], 'x.json')).toBe('[f](<odd/F[1].json>)');
    expect(sameFileTableText('Bees', 'the bees')).toBe('[[#Bees|the bees]]');
    expect(sameFileTableText('Bees [1]', 'the bees')).toBe('the bees');
  });

  it('resolves a link to its file', () => {
    expect(resolveRowLink(rowLinkOf('[[Loot]]')!, files, 'x.json')).toBe('tables/Loot.json');
    expect(resolveRowLink(rowLinkOf('[a](notes/Goblin.md)')!, files, 'x.json')).toBe('notes/Goblin.md');
    expect(resolveRowLink(rowLinkOf('[[#Bees]]')!, files, 'tables/Loot.json')).toBe('tables/Loot.json');
    expect(resolveRowLink(rowLinkOf('[[Missing]]')!, files, 'x.json')).toBeNull();
  });

  it('changes the label of a link and the file a link into the own file points at', () => {
    expect(relabel('[[Loot]]', 'The loot')).toBe('[[Loot|The loot]]');
    expect(relabel('[a](notes/Goblin.md)', '**Boss**')).toBe('[Boss](notes/Goblin.md)');
    expect(relabel('[[Loot]]', '')).toBe('[[Loot]]');
    expect(qualifyLink('[[#Bees|b]]', 'Source')).toBe('[[Source#Bees|b]]');
    expect(qualifyLink('[[#Bees|b]]', null)).toBe('b');
    expect(qualifyLink('[[Other#Bees|b]]', 'Source')).toBe('[[Other#Bees|b]]');
    expect(qualifyLink('plain', 'Source')).toBe('plain');
    expect(entryLabel('[[Spells#Fireball|Big fire]]')).toBe('Big fire');
    expect(entryLabel('a **bold** entry')).toBe('a bold entry');
  });
});

describe('library links in entries', () => {
  it('are plain markdown, not links to a file', () => {
    expect(rowLinkOf('[[library:item/Lucky Tooth|a lucky tooth]]')).toBeNull();
    expect(rowLinkOf('[Tooth](library:item/Lucky%20Tooth)')).toBeNull();
    expect(rowLinkOf('[[Lucky Tooth]]')).not.toBeNull();
  });
});
