import { describe, expect, it } from 'vitest';
import type { Initiative, Participant } from '../../types/initiative';
import { newStatSheet, type StatSheet } from '../../types/statSheet';
import {
  movementLeft,
  movementUsedFor,
  participantResources,
  sheetResources,
  sheetWithResourceUsed,
  speedOf,
  startTurn,
  withResourceUsed,
  withTurnUsed,
} from './resources';

const participant = (patch: Partial<Participant> = {}): Participant => ({
  id: 'p',
  name: 'P',
  initiative: 10,
  hp: { current: 5, max: 5, temp: 0 },
  statusEffects: [],
  concentration: null,
  ...patch,
});

const caster = (): StatSheet => ({
  ...newStatSheet('Monk'),
  speed: 40,
  spellcasting: {
    ability: 'wis',
    slots: [
      { level: 2, max: 2, used: 1 },
      { level: 1, max: 4, used: 0 },
      { level: 3, max: 0, used: 0 },
    ],
    spells: [],
  },
  resources: [
    { name: 'Ki points', max: 5, used: 2, recharge: 'short' },
    { name: '', max: 3, used: 0 },
  ],
});

describe('per-turn resources', () => {
  it('takes the speed from the sheet, the participant or 30 ft', () => {
    expect(speedOf(participant(), undefined)).toBe(30);
    expect(speedOf(participant({ speed: 25 }), undefined)).toBe(25);
    expect(speedOf(participant({ speed: 25 }), caster())).toBe(40);
  });

  it('tracks movement left', () => {
    expect(movementLeft(participant(), 30)).toBe(30);
    expect(movementLeft(participant({ turnUsed: { movement: 20 } }), 30)).toBe(10);
    expect(movementLeft(participant({ turnUsed: { movement: 50 } }), 30)).toBe(0);
    expect(movementUsedFor(10, 30)).toBe(20);
    expect(movementUsedFor(40, 30)).toBe(0);
    expect(movementUsedFor(-5, 30)).toBe(30);
  });

  it('drops values that are not used', () => {
    const p = participant({ turnUsed: { action: true } });
    expect(withTurnUsed(p, { reaction: true })).toEqual({ action: true, reaction: true });
    expect(withTurnUsed(p, { action: false })).toBeUndefined();
    expect(withTurnUsed(p, { movement: 0 })).toEqual({ action: true });
  });

  it('resets only the active participant when their turn starts', () => {
    const init: Initiative = {
      type: 'initiative',
      version: 1,
      name: 'E',
      round: 1,
      currentTurn: 1,
      participants: [
        participant({ id: 'a', turnUsed: { action: true } }),
        participant({ id: 'b', turnUsed: { reaction: true, movement: 15 } }),
      ],
    };
    const next = startTurn(init);
    expect(next.participants[0].turnUsed).toEqual({ action: true });
    expect(next.participants[1].turnUsed).toBeUndefined();
    expect(startTurn(next)).toBe(next);
  });
});

describe('sheet resources', () => {
  it('lists spell slots by level and named custom resources', () => {
    expect(sheetResources(caster())).toEqual([
      { key: 'slot:1', label: 'Level 1', unit: 'level 1 slot', group: 'slot', max: 4, used: 0 },
      { key: 'slot:2', label: 'Level 2', unit: 'level 2 slot', group: 'slot', max: 2, used: 1 },
      { key: 'resource:Ki points', label: 'Ki points', unit: 'ki point', group: 'custom', max: 5, used: 2 },
    ]);
    expect(sheetResources(newStatSheet('Fighter'))).toEqual([]);
    expect(sheetResources({ ...newStatSheet('Odd'), resources: 'nope' } as unknown as StatSheet)).toEqual([]);
  });

  it('uses the sheet amounts when synced and per-copy amounts otherwise', () => {
    const sheet = caster();
    expect(participantResources(participant({ sync: true }), sheet).map((r) => r.used)).toEqual([0, 1, 2]);
    const copy = participant({ resourcesUsed: { 'slot:1': 3, 'resource:Ki points': 9 } });
    expect(participantResources(copy, sheet).map((r) => r.used)).toEqual([3, 0, 5]);
    expect(participantResources(copy, undefined)).toEqual([]);
  });

  it('writes used amounts to the sheet', () => {
    const sheet = caster();
    expect(sheetWithResourceUsed(sheet, 'slot:2', 2).spellcasting!.slots[0].used).toBe(2);
    expect(sheetWithResourceUsed(sheet, 'slot:2', 9).spellcasting!.slots[0].used).toBe(2);
    const ki = sheetWithResourceUsed(sheet, 'resource:Ki points', 4).resources as { used: number; recharge: string }[];
    expect(ki[0]).toEqual({ name: 'Ki points', max: 5, used: 4, recharge: 'short' });
    expect(sheetWithResourceUsed(newStatSheet('X'), 'resource:Ki points', 1)).toEqual(newStatSheet('X'));
  });

  it('stores per-copy amounts sparsely', () => {
    const p = participant({ resourcesUsed: { 'slot:1': 1 } });
    expect(withResourceUsed(p, 'slot:2', 2)).toEqual({ 'slot:1': 1, 'slot:2': 2 });
    expect(withResourceUsed(p, 'slot:1', 0)).toBeUndefined();
  });
});
