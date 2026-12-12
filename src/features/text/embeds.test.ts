import { describe, expect, it } from 'vitest';
import type { RollTable } from '../../types/tables';
import { embedOf, rollOnTable, textLines } from './embeds';

const files = ['Index.md', 'notes/Goblin.md', 'tables/Loot.json', 'maps/map.png'];

describe('embedOf', () => {
  it('finds the file, heading and table of an embed', () => {
    expect(embedOf('Goblin', files, 'Index.md')).toEqual({ file: 'notes/Goblin.md', heading: '' });
    expect(embedOf('Loot#Treasure hoard|alias', files, 'Index.md')).toEqual({
      file: 'tables/Loot.json',
      heading: 'Treasure hoard',
    });
    expect(embedOf('#Part', files, 'Index.md')).toEqual({ file: 'Index.md', heading: 'Part' });
  });

  it('leaves pictures and unknown files to the picture embed', () => {
    expect(embedOf('map.png', files, 'Index.md')).toBeNull();
    expect(embedOf('Nope', files, 'Index.md')).toBeNull();
  });
});

describe('textLines', () => {
  const text =
    '---\ntitle: x\n---\n# Goblin\n\nA **small** [[Wolf|pet]].\n\n## Loot\n\n- coins\n\n### Rare\n\ngem\n\n## Tactics\n\nrun';
  it('skips front matter and strips markdown', () => {
    expect(textLines(text, '').slice(0, 2)).toEqual(['Goblin', 'A small pet.']);
  });

  it('shows the section under a heading, including its subsections', () => {
    expect(textLines(text, 'loot')).toEqual(['- coins', 'Rare', 'gem']);
    expect(textLines(text, 'Missing')).toEqual([]);
  });
});

describe('rollOnTable', () => {
  const table: RollTable = {
    id: 't',
    name: 'T',
    rows: [1, 2, 3, 4].map((n) => ({ id: `r${n}`, text: `${n}` })),
  };
  it('lands on a row of the table', () => {
    for (let i = 0; i < 20; i++) {
      const rolled = rollOnTable(table);
      expect(rolled && rolled.index >= 0 && rolled.index < 4).toBe(true);
    }
    expect(rollOnTable({ ...table, rows: [] })).toBeNull();
  });
});
