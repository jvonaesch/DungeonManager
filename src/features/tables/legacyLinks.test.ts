import { describe, expect, it } from 'vitest';
import { newTables, type Tables } from '../../types/tables';
import { hasLegacyLinks, migrateTables } from './legacyLinks';

const files = ['creatures/goblin.json', 'cards/Spells.json', 'tables/Other.json'];

const file = (rows: object[]): Tables => ({
  ...newTables('T'),
  tables: [
    { id: 'a', name: 'A', rows: rows as never },
    { id: 'b', name: 'Bees', rows: [] },
  ],
});

describe('migrateTables', () => {
  it('writes the old link fields into the texts and drops them', () => {
    const old = file([
      { id: '1', text: 'the boss', file: 'creatures/goblin.json' },
      { id: '2', text: '', file: 'creatures/goblin.json' },
      { id: '3', text: 'Fireball', file: 'cards/Spells.json', card: 'c1' },
      { id: '4', text: 'Bees', table: 'b' },
      { id: '5', text: 'Loot', table: 't9', tableFile: 'tables/Other.json' },
      { id: '6', text: 'plain' },
    ]);
    expect(hasLegacyLinks(old)).toBe(true);
    const names = new Map([
      ['cards/Spells.json\nc1', 'Fireball'],
      ['tables/Other.json\nt9', 'Treasure'],
    ]);
    const next = migrateTables(old, 'tables/T.json', files, names);
    expect(next.tables[0].rows).toEqual([
      { id: '1', text: '[[goblin|the boss]]' },
      { id: '2', text: '[[goblin]]' },
      { id: '3', text: '[[Spells#Fireball|Fireball]]' },
      { id: '4', text: '[[#Bees|Bees]]' },
      { id: '5', text: '[[Other#Treasure|Loot]]' },
      { id: '6', text: 'plain' },
    ]);
    expect(hasLegacyLinks(next)).toBe(false);
    expect(migrateTables(next, 'tables/T.json', files, names)).toBe(next);
  });

  it('keeps what it can when the card or table is gone', () => {
    const old = file([
      { id: '1', text: 'Fireball', file: 'cards/Spells.json', card: 'gone' },
      { id: '2', text: 'Gone', table: 'gone' },
      { id: '3', text: 'Far', table: 'gone', tableFile: 'tables/Other.json' },
    ]);
    const next = migrateTables(old, 'tables/T.json', files, new Map());
    expect(next.tables[0].rows.map((r) => r.text)).toEqual(['[[Spells|Fireball]]', 'Gone', '[[Other|Far]]']);
  });
});
