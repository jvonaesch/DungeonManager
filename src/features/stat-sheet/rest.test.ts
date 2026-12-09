import { describe, expect, it } from 'vitest';
import { newStatSheet, type StatSheet } from '../../types/statSheet';
import { restMessage, restSheet } from './rest';

const tired: StatSheet = {
  ...newStatSheet('Mira'),
  hitPoints: { current: 3, max: 20, temp: 4 },
  deathSaves: { successes: 1, failures: 2 },
  spellcasting: { ability: 'wis', slots: [{ level: 1, max: 3, used: 2 }], spells: [] },
  resources: [
    { name: 'Ki points', max: 3, used: 3, recharge: 'short' },
    { name: 'Rage', max: 2, used: 1, recharge: 'long' },
    { name: 'Sneak attack', max: 1, used: 1, recharge: 'turn' },
    { name: 'Wand charges', max: 7, used: 4 },
  ],
};

describe('rests', () => {
  it('restores short-rest and per-turn resources on a short rest', () => {
    const { sheet, restored } = restSheet(tired, 'short');
    expect(sheet.resources!.map((r) => r.used)).toEqual([0, 1, 0, 4]);
    expect(sheet.spellcasting!.slots[0].used).toBe(2);
    expect(sheet.hitPoints).toEqual(tired.hitPoints);
    expect(restored).toEqual(['Ki points', 'Sneak attack']);
  });

  it('restores everything with a recharge, slots, hit points and death saves on a long rest', () => {
    const { sheet, restored } = restSheet(tired, 'long');
    expect(sheet.resources!.map((r) => r.used)).toEqual([0, 0, 0, 4]);
    expect(sheet.spellcasting!.slots[0].used).toBe(0);
    expect(sheet.hitPoints).toEqual({ current: 20, max: 20, temp: 0 });
    expect(sheet.deathSaves).toBeUndefined();
    expect(restored).toEqual(['Ki points', 'Rage', 'Sneak attack', 'Spell slots', 'Hit points', 'Death saves']);
  });

  it('restores spell slot levels that recharge on a short rest', () => {
    const warlock: StatSheet = {
      ...tired,
      spellcasting: {
        ability: 'cha',
        slots: [
          { level: 1, max: 3, used: 2 },
          { level: 2, max: 2, used: 2, recharge: 'short' },
        ],
        spells: [],
      },
    };
    const short = restSheet(warlock, 'short');
    expect(short.sheet.spellcasting!.slots.map((s) => s.used)).toEqual([2, 0]);
    expect(short.restored).toContain('Spell slots');
    expect(restSheet(warlock, 'long').sheet.spellcasting!.slots.map((s) => s.used)).toEqual([0, 0]);
  });

  it('returns the same sheet when nothing was used', () => {
    const fresh = newStatSheet('Fresh');
    expect(restSheet(fresh, 'long')).toEqual({ sheet: fresh, restored: [] });
    expect(restSheet(fresh, 'long').sheet).toBe(fresh);
  });

  it('describes what came back', () => {
    expect(restMessage('short', [])).toBe('Short rest: nothing to restore.');
    expect(restMessage('long', ['Rage'])).toBe('Long rest: Rage back.');
    expect(restMessage('long', ['Rage', 'Spell slots', 'Hit points'], 'Mira')).toBe(
      'Long rest (Mira): Rage, Spell slots and Hit points back.',
    );
  });
});
