import { describe, expect, it } from 'vitest';
import { initiativeSchema, newInitiative, type Initiative, type Participant } from '../../types/initiative';
import { roundsLeft } from '../stat-sheet/effectRounds';
import { newStatSheet } from '../../types/statSheet';
import {
  activeParticipant,
  adHocParticipant,
  addParticipants,
  applyDamage,
  applyHealing,
  creatureNames,
  dropParticipant,
  hasPreviousTurn,
  isSorted,
  jumpToTurn,
  moveParticipant,
  nextTurn,
  participantsFromSheet,
  participantsFromTemplate,
  previousTurn,
  passEffectRounds,
  removeParticipant,
  resetEncounter,
  sortByInitiative,
  sortTurnOrder,
  noInitiativeStart,
  setInitiative,
  turnIndex,
  uniqueId,
  uniqueName,
} from './turnOrder';

const participant = (id: string, initiative: number | null, dexModifier?: number): Participant => ({
  id,
  name: id,
  initiative,
  dexModifier,
  hp: { current: 1, max: 1, temp: 0 },
  statusEffects: [],
  concentration: null,
});

const encounter = (ids: string[], currentTurn = 0, round = 1): Initiative => ({
  ...newInitiative('Test'),
  round,
  currentTurn,
  participants: ids.map((id, i) => participant(id, 20 - i)),
});

const ids = (init: Initiative) => init.participants.map((p) => p.id);

describe('sortByInitiative', () => {
  it('sorts highest first, breaks ties by dex and puts unrolled last', () => {
    const sorted = sortByInitiative([
      participant('a', 10, 1),
      participant('b', null),
      participant('c', 15),
      participant('d', 10, 3),
    ]);
    expect(sorted.map((p) => p.id)).toEqual(['c', 'd', 'a', 'b']);
    expect(isSorted(sorted)).toBe(true);
    expect(isSorted([participant('x', 1), participant('y', 5)])).toBe(false);
  });

  it('keeps the active participant active when sorting', () => {
    const init = {
      ...encounter(['a', 'b', 'c'], 1),
      participants: [participant('a', 5), participant('b', 10), participant('c', 15)],
    };
    const sorted = sortTurnOrder(init);
    expect(ids(sorted)).toEqual(['c', 'b', 'a']);
    expect(activeParticipant(sorted)?.id).toBe('b');
  });
});

describe('turns and rounds', () => {
  it('advances turns and starts a new round after the last participant', () => {
    let init = encounter(['a', 'b']);
    init = nextTurn(init);
    expect([init.currentTurn, init.round]).toEqual([1, 1]);
    init = nextTurn(init);
    expect([init.currentTurn, init.round]).toEqual([0, 2]);
    init = previousTurn(init);
    expect([init.currentTurn, init.round]).toEqual([1, 1]);
    init = previousTurn(previousTurn(init));
    expect([init.currentTurn, init.round]).toEqual([0, 1]);
  });

  it('follows initiative order, not the stored order', () => {
    let init: Initiative = {
      ...encounter(['a', 'b', 'c'], 1),
      participants: [participant('a', 5), participant('b', 18), participant('c', 12)],
    };
    const turns: string[] = [];
    for (let i = 0; i < 3; i++) {
      init = nextTurn(init);
      turns.push(activeParticipant(init)!.id);
    }
    expect(turns).toEqual(['c', 'a', 'b']);
    expect(init.round).toBe(2);
    init = previousTurn(init);
    expect([activeParticipant(init)?.id, init.round]).toEqual(['a', 1]);
    init = previousTurn(previousTurn(init));
    expect([activeParticipant(init)?.id, init.round]).toEqual(['b', 1]);
    expect(hasPreviousTurn(init)).toBe(false);
  });

  it('counts effect durations down each round and back up when going back', () => {
    const start = encounter(['a', 'b']);
    start.participants[0] = { ...start.participants[0], statusEffects: ['Bless'], effectRounds: { Bless: 2 } };
    const step = (init: Initiative, move: (i: Initiative) => Initiative) => passEffectRounds(init.round, move(init));
    const left = (init: Initiative) => roundsLeft(init.participants[0].effectRounds, 'Bless');
    expect(left(start)).toBe(2);
    let init = step(start, nextTurn);
    expect(left(init)).toBe(2);
    init = step(init, nextTurn);
    expect(left(init)).toBe(1);
    for (let i = 0; i < 4; i++) init = step(init, nextTurn);
    expect(left(init)).toBe(0);
    for (let i = 0; i < 3; i++) init = step(init, previousTurn);
    expect(left(init)).toBe(1);
    expect(passEffectRounds(init.round, init)).toBe(init);
    expect(init.participants[1].effectRounds).toBeUndefined();
  });

  it('removes effects that ran out going forward when asked to', () => {
    const start = encounter(['a']);
    start.participants[0] = {
      ...start.participants[0],
      statusEffects: ['Bless', 'Prone'],
      effectRounds: { Bless: 1 },
    };
    const next = passEffectRounds(start.round, nextTurn(start), true);
    expect(next.participants[0].statusEffects).toEqual(['Prone']);
    expect(next.participants[0].effectRounds).toBeUndefined();
    // Not when going back, and not when switched off.
    const marked = passEffectRounds(start.round, nextTurn(start));
    expect(marked.participants[0].statusEffects).toEqual(['Bless', 'Prone']);
  });

  it('migrates durations stored as end rounds', () => {
    const parsed = initiativeSchema.parse({
      ...encounter(['a'], 1, 3),
      participants: [{ ...encounter(['a'], 1).participants[0], effectEnds: { Bless: 5, Hex: 2 } }],
    });
    expect(parsed.participants[0].effectRounds).toEqual({ Bless: 2, Hex: -1 });
    expect(parsed.participants[0]).not.toHaveProperty('effectEnds');
  });

  it('does nothing without participants and resets to round 1', () => {
    const empty = newInitiative('Empty');
    expect(nextTurn(empty)).toBe(empty);
    const reset = resetEncounter(encounter(['a', 'b'], 1, 4));
    expect([reset.currentTurn, reset.round]).toEqual([0, 1]);
    expect(reset.participants.every((p) => p.initiative === null)).toBe(true);
  });
});

describe('jumpToTurn', () => {
  it('gives the turn to a participant in the same round, not to one without initiative', () => {
    const init: Initiative = {
      ...encounter(['a', 'b', 'c'], 0, 2),
      participants: [participant('a', 18), participant('b', 12), participant('c', null)],
    };
    expect(jumpToTurn(init, 1)).toMatchObject({ currentTurn: 1, round: init.round });
    expect(jumpToTurn(init, 2)).toBe(init);
    expect(jumpToTurn(init, turnIndex(init))).toBe(init);
    expect(jumpToTurn(init, 9)).toBe(init);
  });
});

describe('participants without initiative', () => {
  /** a (20), b (none), c (18), d (none): b and d never get a turn. */
  const mixed = (currentTurn = 0, round = 1): Initiative => ({
    ...encounter(['a', 'b', 'c', 'd'], currentTurn, round),
    participants: [participant('a', 20), participant('b', null), participant('c', 18), participant('d', null)],
  });

  it('finds the block without initiative at the end of the stored order', () => {
    expect(noInitiativeStart(mixed().participants)).toBe(3);
    expect(noInitiativeStart([participant('a', 20)])).toBe(1);
    expect(noInitiativeStart([participant('b', null), participant('d', null)])).toBe(0);
  });

  it('moves cleared participants into the block and rolled ones out of it', () => {
    const cleared = setInitiative(mixed(), 'c', null);
    expect(ids(cleared)).toEqual(['a', 'c', 'b', 'd']);
    expect(noInitiativeStart(cleared.participants)).toBe(1);
    // The active participant loses their initiative: the turn passes to the next one with a value.
    const turn = setInitiative({ ...mixed(), participants: [...mixed().participants, participant('e', 5)] }, 'a', null);
    expect(activeParticipant(turn)?.id).toBe('c');
    const rolled = setInitiative(setInitiative(mixed(), 'c', null), 'c', 12);
    expect(ids(rolled)).toEqual(['a', 'c', 'b', 'd']);
    // Outside the block a participant keeps its place.
    expect(ids(setInitiative(mixed(), 'b', 7))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('skips them when turns move forwards and backwards', () => {
    let init = nextTurn(mixed());
    expect([init.currentTurn, init.round]).toEqual([2, 1]);
    init = nextTurn(init);
    expect([init.currentTurn, init.round]).toEqual([0, 2]);
    init = previousTurn(init);
    expect([init.currentTurn, init.round]).toEqual([2, 1]);
    init = previousTurn(init);
    expect([init.currentTurn, init.round]).toEqual([0, 1]);
    expect(hasPreviousTurn(init)).toBe(false);
    expect(previousTurn(init).currentTurn).toBe(0);
  });

  it('passes the turn on when the active participant loses their initiative', () => {
    // Pointing at b (cleared): the turn is with c, the next one with initiative; after d it wraps to a.
    expect(activeParticipant(mixed(1))?.id).toBe('c');
    expect(turnIndex(mixed(3))).toBe(0);
    expect(nextTurn(mixed(1)).currentTurn).toBe(0);
  });

  it('has no turn while nobody has initiative', () => {
    const init = { ...mixed(), participants: [participant('b', null), participant('d', null)] };
    expect(turnIndex(init)).toBe(-1);
    expect(activeParticipant(init)).toBeUndefined();
    expect(nextTurn(init)).toBe(init);
    expect(previousTurn(init)).toBe(init);
    expect(hasPreviousTurn(init)).toBe(false);
  });

  it('moves participants past each other; moving into the block clears the initiative', () => {
    const init = moveParticipant(mixed(), 'c', -1);
    expect(ids(init)).toEqual(['a', 'c', 'b', 'd']);
    expect(activeParticipant(init)?.id).toBe('a');
    const down = moveParticipant(mixed(), 'c', 1);
    expect(ids(down)).toEqual(['a', 'b', 'd', 'c']);
    expect(down.participants[3].initiative).toBeNull();
    expect(moveParticipant(mixed(), 'a', -1)).toEqual(mixed());
  });
});

describe('adding, removing and moving', () => {
  it('keeps the turn with the same participant when an earlier one is removed', () => {
    const init = removeParticipant(encounter(['a', 'b', 'c'], 2), 'a');
    expect(ids(init)).toEqual(['b', 'c']);
    expect(activeParticipant(init)?.id).toBe('c');
  });

  it('passes the turn on when the active (last) participant is removed', () => {
    expect(removeParticipant(encounter(['a', 'b'], 1), 'b').currentTurn).toBe(0);
    expect(removeParticipant(encounter(['a'], 0), 'a').currentTurn).toBe(0);
  });

  it('moves participants and keeps the active one', () => {
    const init = moveParticipant(encounter(['a', 'b', 'c'], 0), 'a', 1);
    expect(ids(init)).toEqual(['b', 'a', 'c']);
    expect(activeParticipant(init)?.id).toBe('a');
    expect(moveParticipant(init, 'b', -1)).toBe(init);
  });

  it('numbers duplicate names and ids', () => {
    expect(uniqueName('Goblin', ['Goblin', 'Goblin 2'])).toBe('Goblin 3');
    expect(uniqueId('Aria Windrunner', [])).toBe('aria-windrunner');
    expect(uniqueId('Goblin', ['goblin'])).toBe('goblin-2');
    const init = addParticipants(newInitiative('x'), [adHocParticipant(newInitiative('x'), 'Guard')]);
    expect(adHocParticipant(init, 'Guard')).toMatchObject({ id: 'guard-2', name: 'Guard 2', initiative: null });
  });

  it('continues the numbering of creature copies', () => {
    expect(creatureNames('Goblin', 1, [])).toEqual(['Goblin']);
    expect(creatureNames('Goblin', 2, [])).toEqual(['Goblin 1', 'Goblin 2']);
    expect(creatureNames('Goblin', 1, ['Goblin 1', 'Goblin 2'])).toEqual(['Goblin 3']);
    expect(creatureNames('Goblin', 2, ['Goblin'])).toEqual(['Goblin 2', 'Goblin 3']);
    expect(creatureNames('Orc (big)', 1, ['Orc (big) 1'])).toEqual(['Orc (big) 2']);
  });

  it('links characters with sync and numbers creature copies with their own HP', () => {
    const hero = { ...newStatSheet('Aria'), hitPoints: { current: 5, max: 20, temp: 2 }, statusEffects: ['Poisoned'] };
    expect(participantsFromSheet(newInitiative('x'), 'characters/aria.json', hero)).toEqual([
      expect.objectContaining({
        name: 'Aria',
        statSheet: 'characters/aria.json',
        sync: true,
        dexModifier: 0,
        hp: { current: 5, max: 20, temp: 2 },
        statusEffects: ['Poisoned'],
      }),
    ]);
    const goblin = { ...newStatSheet('Goblin'), kind: 'creature' as const, hitPoints: { current: 3, max: 7, temp: 0 } };
    const copies = participantsFromSheet(newInitiative('x'), 'creatures/goblin.json', goblin, 2);
    expect(copies.map((p) => [p.id, p.name, p.sync, p.hp.current])).toEqual([
      ['goblin-1', 'Goblin 1', false, 7],
      ['goblin-2', 'Goblin 2', false, 7],
    ]);
  });
});

describe('hit points', () => {
  it('takes damage from temporary hit points first and never below 0', () => {
    expect(applyDamage({ current: 10, max: 10, temp: 3 }, 5)).toEqual({ current: 8, max: 10, temp: 0 });
    expect(applyDamage({ current: 4, max: 10, temp: 0 }, 9)).toEqual({ current: 0, max: 10, temp: 0 });
  });

  it('heals up to the maximum', () => {
    expect(applyHealing({ current: 8, max: 10, temp: 0 }, 5)).toEqual({ current: 10, max: 10, temp: 0 });
    expect(applyHealing({ current: -2, max: 10, temp: 0 }, 3)).toEqual({ current: 3, max: 10, temp: 0 });
  });

  it('adds unlinked copies of a template sheet (e.g. an SRD creature)', () => {
    const ogre = {
      ...newStatSheet('Ogre'),
      kind: 'creature' as const,
      armorClass: 11,
      speed: 40,
      hitPoints: { current: 3, max: 59, temp: 0 },
      abilities: { str: 19, dex: 8, con: 16, int: 5, wis: 7, cha: 7 },
    };
    const init = addParticipants(newInitiative('x'), [adHocParticipant(newInitiative('x'), 'Ogre')]);
    const copies = participantsFromTemplate(init, ogre, 2);
    expect(copies).toEqual([
      expect.objectContaining({ id: 'ogre-2', name: 'Ogre 2', armorClass: 11, speed: 40, dexModifier: -1 }),
      expect.objectContaining({ id: 'ogre-3', name: 'Ogre 3', hp: { current: 59, max: 59, temp: 0 } }),
    ]);
    expect(copies[0].statSheet).toBeUndefined();
  });
});

describe('participantsFromTemplate', () => {
  const goblin = {
    ...newStatSheet('Goblin'),
    kind: 'creature' as const,
    armorClass: 15,
    speed: 30,
    initiativeBonus: 1,
    abilities: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
    hitPoints: { current: 2, max: 7, temp: 3 },
  };

  it('adds unlinked, numbered copies of a creature with the sheet values', () => {
    const init = { ...newInitiative('Test'), participants: [] };
    const added = participantsFromTemplate(init, goblin, 2);
    expect(added.map((p) => p.name)).toEqual(['Goblin 1', 'Goblin 2']);
    expect(added[0]).toEqual({
      id: 'goblin-1',
      name: 'Goblin 1',
      initiative: null,
      dexModifier: 3,
      armorClass: 15,
      speed: 30,
      hp: { current: 7, max: 7, temp: 0 },
      statusEffects: [],
      concentration: null,
    });
    expect(added[0]).not.toHaveProperty('statSheet');
  });

  it('adds a character once', () => {
    const init = addParticipants(newInitiative('Test'), [adHocParticipant(newInitiative('Test'), 'Aria')]);
    const added = participantsFromTemplate(init, newStatSheet('Aria'), 3);
    expect(added.map((p) => p.name)).toEqual(['Aria 2']);
  });
});

describe('dropParticipant', () => {
  const init = (): Initiative => ({
    ...encounter(['a', 'b', 'c', 'd'], 0),
    participants: [participant('a', 20), participant('b', 15), participant('c', 10), participant('d', null)],
  });

  it('swaps, inserts before and after, and keeps the turn with the same participant', () => {
    expect(ids(dropParticipant(init(), 'a', 'c', 'swap'))).toEqual(['c', 'b', 'a', 'd']);
    expect(activeParticipant(dropParticipant(init(), 'a', 'c', 'swap'))?.id).toBe('a');
    expect(ids(dropParticipant(init(), 'c', 'a', 'before'))).toEqual(['c', 'a', 'b', 'd']);
    expect(ids(dropParticipant(init(), 'a', 'b', 'after'))).toEqual(['b', 'a', 'c', 'd']);
    expect(ids(dropParticipant(init(), 'a', 'c', 'after'))).toEqual(['b', 'c', 'a', 'd']);
  });

  it('ignores drops on itself', () => {
    const start = init();
    expect(dropParticipant(start, 'a', 'a', 'before')).toBe(start);
  });

  it('keeps no initiative when a participant is dragged up, and clears it when dropped into the block', () => {
    const value = (i: Initiative, id: string) => i.participants.find((p) => p.id === id)?.initiative;
    const up = dropParticipant(init(), 'd', 'b', 'before');
    expect(ids(up)).toEqual(['a', 'd', 'b', 'c']);
    expect(value(up, 'd')).toBeNull();
    expect(noInitiativeStart(up.participants)).toBe(4);
    const down = dropParticipant(init(), 'b', 'd', 'before');
    expect(ids(down)).toEqual(['a', 'c', 'b', 'd']);
    expect(value(down, 'b')).toBeNull();
    expect(noInitiativeStart(down.participants)).toBe(2);
    const swapped = dropParticipant(init(), 'a', 'd', 'swap');
    expect(ids(swapped)).toEqual(['d', 'b', 'c', 'a']);
    expect(value(swapped, 'a')).toBeNull();
    // The turn stays with a participant that still has initiative.
    expect(activeParticipant(up)?.id).toBe('a');
  });
});
