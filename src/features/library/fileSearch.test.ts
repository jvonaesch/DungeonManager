import { describe, expect, it } from 'vitest';
import { parseDataFile } from '../../types/dataFile';
import { entriesOfFile, matchesQuery } from './fileSearch';

const parse = (data: object) => parseDataFile(JSON.stringify(data));

describe('entriesOfFile', () => {
  it('finds item cards and the equipment of stat sheets, without ids or quantities', () => {
    const index = parse({
      type: 'cardIndex',
      version: 1,
      name: 'Loot',
      cards: [
        { kind: 'item', id: 'c1', name: 'Rope', notes: '50 ft' },
        { kind: 'feature', id: 'c2', name: 'Rage', description: 'Angry' },
      ],
    });
    expect(entriesOfFile('items', 'loot.json', index)).toEqual([
      { entry: { name: 'Rope', notes: '50 ft' }, file: 'loot.json', origin: 'Card index', card: 'c1' },
    ]);
    expect(entriesOfFile('features', 'loot.json', index)[0].entry).toEqual({ name: 'Rage', description: 'Angry' });
    expect(entriesOfFile('spells', 'loot.json', index)).toEqual([]);
  });

  it('finds item files and stat sheet entries', () => {
    const item = parse({ type: 'item', version: 1, name: 'Torch' });
    expect(entriesOfFile('items', 'Torch.json', item)[0]).toMatchObject({ file: 'Torch.json', origin: 'Item file' });
    expect(entriesOfFile('spells', 'Torch.json', item)).toEqual([]);
  });
});

describe('matchesQuery', () => {
  it('needs every word, ignoring case', () => {
    expect(matchesQuery('Fire Bolt', 'bolt fire')).toBe(true);
    expect(matchesQuery('Fire Bolt', 'ice')).toBe(false);
  });
});
