import { describe, expect, it } from 'vitest';
import { changedPaths, needsEditMode } from './editModeChanges';
import { newStatSheet } from '../../types/statSheet';
import { newInitiative, type Participant } from '../../types/initiative';

const sheet = newStatSheet('Aria');

describe('changes that need edit mode', () => {
  it('lists the paths of changed values', () => {
    expect(changedPaths({ a: { b: 1, c: [1] } }, { a: { b: 2, c: [1, 2] } })).toEqual([
      { path: ['a', 'b'] },
      { path: ['a', 'c'], lengthChanged: true },
    ]);
  });

  it('stat sheets: max HP and names need edit mode, current HP and conditions do not', () => {
    const hp = (p: Partial<typeof sheet.hitPoints>) => ({ ...sheet, hitPoints: { ...sheet.hitPoints, ...p } });
    expect(needsEditMode('statSheet', sheet, hp({ max: 20 }))).toBe(true);
    expect(needsEditMode('statSheet', sheet, { ...sheet, name: 'Bria' })).toBe(true);
    expect(needsEditMode('statSheet', sheet, hp({ current: 3, temp: 2 }))).toBe(false);
    expect(needsEditMode('statSheet', sheet, { ...sheet, statusEffects: ['Poisoned'], concentration: 'Bless' })).toBe(
      false,
    );
    expect(needsEditMode('statSheet', sheet, { ...sheet, deathSaves: { successes: 1, failures: 0 } })).toBe(false);
  });

  it('initiative: turns, HP, sorting and adding participants are view mode; renaming is not', () => {
    const p = (id: string, initiative: number): Participant => ({
      id,
      name: id,
      initiative,
      hp: { current: 5, max: 5, temp: 0 },
      statusEffects: [],
      concentration: null,
    });
    const init = { ...newInitiative('Ambush'), participants: [p('a', 3), p('b', 15)] };
    const [a, b] = init.participants;
    expect(needsEditMode('initiative', init, { ...init, round: 2, currentTurn: 1 })).toBe(false);
    expect(needsEditMode('initiative', init, { ...init, participants: [b, a] })).toBe(false);
    expect(needsEditMode('initiative', init, { ...init, participants: [a, b, p('c', 1)] })).toBe(false);
    expect(
      needsEditMode('initiative', init, { ...init, participants: [{ ...a, hp: { ...a.hp, current: 1 } }, b] }),
    ).toBe(false);
    expect(needsEditMode('initiative', init, { ...init, participants: [{ ...a, name: 'Goblin' }, b] })).toBe(true);
    expect(needsEditMode('initiative', init, { ...init, name: 'Other' })).toBe(true);
  });

  it('other files never need edit mode', () => {
    expect(needsEditMode(null, { a: 1 }, { a: 2 })).toBe(false);
  });
});
