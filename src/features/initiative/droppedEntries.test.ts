import { describe, expect, it } from 'vitest';
import { addDroppedEntries } from './droppedEntries';
import { parseDataFile } from '../../types/dataFile';
import { exampleFiles } from '../campaign/example';
import type { Initiative } from '../../types/initiative';
import type { StatSheet } from '../../types/statSheet';

const parse = <T>(path: string) => {
  const parsed = parseDataFile(exampleFiles[path]);
  if (parsed.status !== 'valid') throw new Error(`${path} is invalid`);
  return parsed.data as T;
};
const goblin = parse<StatSheet>('creatures/goblin.json');
const empty: Initiative = { type: 'initiative', version: 1, name: 'E', round: 1, currentTurn: 0, participants: [] };
const hp = { current: 8, max: 8, temp: 0 };

describe('addDroppedEntries', () => {
  it('adds sheets and party members in order', () => {
    const next = addDroppedEntries(empty, [
      { kind: 'sheet', path: 'creatures/goblin.json', sheet: goblin },
      {
        kind: 'member',
        member: { id: 'torch', name: 'Torch bearer', armorClass: 11, hp, statusEffects: [], concentration: null },
      },
      {
        kind: 'member',
        member: {
          id: 'g',
          name: 'Goblin',
          statSheet: 'creatures/goblin.json',
          sync: true,
          hp,
          statusEffects: [],
          concentration: null,
        },
        sheet: goblin,
      },
    ]);
    expect(next.participants.map((p) => p.name)).toEqual(['Goblin', 'Torch bearer', 'Goblin 2']);
    expect(next.participants[1]).toMatchObject({ armorClass: 11, initiative: null });
  });

  it('returns the same initiative without entries', () => {
    expect(addDroppedEntries(empty, [])).toBe(empty);
  });
});
