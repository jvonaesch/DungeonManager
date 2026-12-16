import { describe, expect, it, vi } from 'vitest';
import {
  castingTimeUse,
  parseUseCode,
  spendForParticipant,
  spendOnSheet,
  spendTurnAction,
  spentForParticipant,
  spentOnSheet,
  turnSpent,
} from './useCode';
import { newStatSheet, type StatSheet } from '../../types/statSheet';
import type { Initiative } from '../../types/initiative';
import { parseMarkdown } from './../text/markdown';

describe('parseUseCode', () => {
  it('reads turn actions, resources and spell slots, with a quantity', () => {
    expect(parseUseCode('action')).toMatchObject({ kind: 'turn', turn: 'action', quantity: 1, label: 'Action' });
    expect(parseUseCode(' Bonus  Action ')).toMatchObject({ kind: 'turn', turn: 'bonusAction' });
    expect(parseUseCode('reaction; 2')).toMatchObject({ turn: 'reaction', quantity: 2 });
    expect(parseUseCode('resource: Ki points; 3')).toMatchObject({ kind: 'resource', name: 'Ki points', quantity: 3 });
    expect(parseUseCode('spell: 3, wis')).toMatchObject({ kind: 'slot', level: 3, ability: 'wis', quantity: 1 });
    expect(parseUseCode('spell: 2')).toMatchObject({ level: 2 });
  });
  it('leaves other code alone', () => {
    for (const code of ['actions', 'action; x', 'resource:', 'spell: 0', 'spell: wis', 'action; 1; 2', 'npm run'])
      expect(parseUseCode(code)).toBeNull();
  });
  it('is found in markdown as an inline node', () => {
    const [block] = parseMarkdown('Use `bonus action` now');
    expect(JSON.stringify(block)).toContain('"type":"use"');
  });
});

function sheet(): StatSheet {
  return {
    ...newStatSheet('Test'),
    spellcasting: { ability: 'wis', slots: [{ level: 1, max: 2, used: 0 }], spells: [] },
    resources: [{ name: 'Rage', max: 3, used: 1 }],
  } as StatSheet;
}

describe('spendOnSheet', () => {
  it('spends resources and slots, several at a time', () => {
    const rage = spendOnSheet(sheet(), parseUseCode('resource: rage; 2')!);
    expect('sheet' in rage && (rage.sheet as { resources: { used: number }[] }).resources[0].used).toBe(3);
    const slot = spendOnSheet(sheet(), parseUseCode('spell: 1')!);
    expect('sheet' in slot && slot.sheet.spellcasting?.slots[0].used).toBe(1);
  });
  it('says why it did not spend', () => {
    expect(spendOnSheet(sheet(), parseUseCode('resource: Rage; 3')!)).toEqual({ error: 'Not enough left (2)' });
    expect(spendOnSheet(sheet(), parseUseCode('resource: Ki')!)).toEqual({ error: 'No resource "Ki"' });
    expect(spendOnSheet(sheet(), parseUseCode('spell: 4')!)).toEqual({ error: 'No level 4 spell slots' });
  });
});

describe('spendTurnAction', () => {
  const init = {
    round: 1,
    turn: 0,
    participants: [
      { id: 'a', name: 'A', statSheet: 'x.json', initiative: 10, hp: { current: 1, max: 1, temp: 0 } },
      { id: 'b', name: 'B', initiative: 5, hp: { current: 1, max: 1, temp: 0 } },
    ],
  } as unknown as Initiative;
  it('marks the action of the participant that follows the sheet', () => {
    const next = spendTurnAction(init, 'x.json', 'bonusAction')!;
    expect(next.participants[0].turnUsed).toEqual({ bonusAction: true });
    expect(next.participants[1].turnUsed).toBeUndefined();
  });
  it('is null when nobody follows the sheet', () => expect(spendTurnAction(init, 'other.json', 'action')).toBeNull());
});

describe('spendForParticipant', () => {
  const p = { id: 'a', name: 'A', initiative: 1, hp: { current: 1, max: 1, temp: 0 } } as never;
  it('marks turn actions and spends slots and resources through the callbacks', () => {
    const onUpdate = vi.fn();
    const onResource = vi.fn();
    expect(spendForParticipant(p, sheet(), parseUseCode('reaction')!, onUpdate, onResource)).toBeUndefined();
    expect(onUpdate).toHaveBeenCalledWith({ turnUsed: { reaction: true } });
    expect(spendForParticipant(p, sheet(), parseUseCode('resource: Rage')!, onUpdate, onResource)).toBeUndefined();
    expect(onResource).toHaveBeenCalledWith('resource:Rage', 1);
    expect(spendForParticipant(p, sheet(), parseUseCode('spell: 1; 2')!, onUpdate, onResource)).toBeUndefined();
    expect(onResource).toHaveBeenLastCalledWith('slot:1', 2);
  });
  it('says why nothing was spent', () => {
    const none = vi.fn();
    expect(spendForParticipant(p, sheet(), parseUseCode('resource: Rage; 4')!, none, none)).toBe('Not enough left (3)');
    expect(spendForParticipant(p, undefined, parseUseCode('spell: 1')!, none, none)).toBe('No level 1 spell slots');
    expect(none).not.toHaveBeenCalled();
  });
});

describe('used up', () => {
  const p = { id: 'a', name: 'A', statSheet: 'x.json', turnUsed: { bonusAction: true }, initiative: 1 } as never;
  it('tells whether a resource, slot or action cannot be spent now', () => {
    const used = { ...sheet(), resources: [{ name: 'Rage', max: 3, used: 3 }] } as StatSheet;
    expect(spentOnSheet(used, parseUseCode('resource: Rage')!)).toBe(true);
    expect(spentOnSheet(sheet(), parseUseCode('resource: Rage; 2')!)).toBe(false);
    expect(spentOnSheet(sheet(), parseUseCode('resource: Rage; 3')!)).toBe(true);
    expect(spentOnSheet(sheet(), parseUseCode('resource: Unknown')!)).toBe(false);
    expect(spentForParticipant(p, sheet(), parseUseCode('bonus action')!)).toBe(true);
    expect(spentForParticipant(p, sheet(), parseUseCode('action')!)).toBe(false);
    const init = { round: 1, turn: 0, participants: [p] } as unknown as Initiative;
    expect(turnSpent(init, 'x.json', 'bonusAction')).toBe(true);
    expect(turnSpent(init, 'x.json', 'reaction')).toBe(false);
    expect(turnSpent(init, 'other.json', 'bonusAction')).toBe(false);
  });
});

describe('castingTimeUse', () => {
  it('finds the action by keyword', () => {
    expect(castingTimeUse('1 action')).toMatchObject({ turn: 'action' });
    expect(castingTimeUse('1 Bonus Action')).toMatchObject({ turn: 'bonusAction' });
    expect(castingTimeUse('1 reaction, which you take when you are hit')).toMatchObject({ turn: 'reaction' });
    expect(castingTimeUse('1 action or 8 hours')).toMatchObject({ turn: 'action' });
  });
  it('ignores times that are not an action of the turn', () => {
    expect(castingTimeUse('10 minutes')).toBeNull();
    expect(castingTimeUse('1 hour (ritual)')).toBeNull();
    expect(castingTimeUse('')).toBeNull();
  });
});
