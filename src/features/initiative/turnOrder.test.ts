import { describe, expect, it } from 'vitest';
import type { Participant } from '../../types/initiative';
import { sortByInitiative } from './turnOrder';

const participant = (id: string, initiative: number | null, dexModifier?: number): Participant => ({
  id,
  name: id,
  initiative,
  dexModifier,
  hp: { current: 1, max: 1, temp: 0 },
  statusEffects: [],
  concentration: null,
});

describe('sortByInitiative', () => {
  it('sorts highest first, breaks ties by dex and puts unrolled last', () => {
    const sorted = sortByInitiative([
      participant('a', 10, 1),
      participant('b', null),
      participant('c', 15),
      participant('d', 10, 3),
    ]);
    expect(sorted.map((p) => p.id)).toEqual(['c', 'd', 'a', 'b']);
  });
});
