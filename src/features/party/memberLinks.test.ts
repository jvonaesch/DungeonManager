import { describe, expect, it } from 'vitest';
import type { PartyMember } from '../../types/party';
import type { StatSheet } from '../../types/statSheet';
import { overwrittenByLink, syncPatch } from './memberLinks';

const sheet = (kind: 'character' | 'creature') =>
  ({
    kind,
    name: 'Giant Rat',
    armorClass: 12,
    hitPoints: { current: 7, max: 7, temp: 0 },
    statusEffects: [],
    concentration: null,
  }) as unknown as StatSheet;
const member = (patch: Partial<PartyMember> = {}): PartyMember => ({
  id: 'm',
  name: 'giant rat',
  hp: { current: 7, max: 7, temp: 0 },
  statusEffects: [],
  concentration: null,
  ...patch,
});

describe('overwrittenByLink', () => {
  it('lists nothing when the card already agrees with the sheet', () => {
    expect(overwrittenByLink(member({ armorClass: 12 }), sheet('character'))).toEqual([]);
  });
  it('lists what a synced character takes over from the sheet', () => {
    expect(
      overwrittenByLink(
        member({ name: 'Rat', hp: { current: 3, max: 7, temp: 0 }, statusEffects: ['Prone'] }),
        sheet('character'),
      ),
    ).toEqual(['the name', 'the hit points', 'the status effects']);
  });
  it('leaves the own values of a creature copy alone, except its armor class', () => {
    expect(
      overwrittenByLink(
        member({ name: 'Rat', hp: { current: 1, max: 7, temp: 0 }, armorClass: 10 }),
        sheet('creature'),
      ),
    ).toEqual(['the armor class']);
  });
});

describe('syncPatch', () => {
  const live = {
    ...sheet('character'),
    hitPoints: { current: 4, max: 9, temp: 1 },
    statusEffects: ['Prone'],
  } as StatSheet;
  it('keeps the values the sheet showed when un-syncing', () => {
    expect(syncPatch(live, false, 'Rat')).toEqual({
      sync: false,
      name: 'Rat',
      hp: { current: 4, max: 9, temp: 1 },
      statusEffects: ['Prone'],
      concentration: null,
    });
  });
  it('takes the sheet values when syncing', () => {
    expect(syncPatch(live, true, 'Rat')).toMatchObject({ sync: true, hp: { current: 4 } });
  });
});
