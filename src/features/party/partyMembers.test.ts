import { spendHitDice } from '../stat-sheet/hitDice';
import { describe, expect, it } from 'vitest';
import { newParty, type Party } from '../../types/party';
import { newInitiative } from '../../types/initiative';
import { newStatSheet, type StatSheet } from '../../types/statSheet';
import {
  addMembers,
  adHocMember,
  memberFromSheet,
  membersFromTemplate,
  moveMember,
  participantFromMember,
  readMemberDrag,
  restMembers,
} from './partyMembers';

const mira: StatSheet = {
  ...newStatSheet('Mira'),
  hitPoints: { current: 4, max: 12, temp: 0 },
  resources: [{ name: 'Ki points', max: 2, used: 2, recharge: 'short' }],
};
const goblin: StatSheet = { ...newStatSheet('Goblin'), kind: 'creature', hitPoints: { current: 3, max: 7, temp: 0 } };

describe('party members', () => {
  it('copies SRD creatures without a sheet link, one per count', () => {
    const members = membersFromTemplate({ ...goblin, armorClass: 15 }, 2);
    expect(members).toHaveLength(2);
    expect(members[0]).toMatchObject({ name: 'Goblin', armorClass: 15, hp: { current: 7, max: 7, temp: 0 } });
    expect(members[0].statSheet).toBeUndefined();
    expect(addMembers(newParty('P'), members).members.map((m) => m.name)).toEqual(['Goblin', 'Goblin 2']);
    expect(membersFromTemplate(mira, 3)).toHaveLength(1);
  });

  it('links characters and copies creatures from a sheet', () => {
    expect(memberFromSheet('mira.json', mira)).toMatchObject({ name: 'Mira', statSheet: 'mira.json', sync: true });
    expect(memberFromSheet('goblin.json', goblin)).toMatchObject({
      name: 'Goblin',
      sync: false,
      hp: { current: 7, max: 7, temp: 0 },
    });
  });

  it('adds members with unique names and skips sheets that are already synced', () => {
    let party = addMembers(newParty('Heroes'), [memberFromSheet('mira.json', mira), adHocMember('Guard')]);
    party = addMembers(party, [memberFromSheet('mira.json', mira), adHocMember('Guard')]);
    expect(party.members.map((m) => [m.id, m.name])).toEqual([
      ['mira', 'Mira'],
      ['guard', 'Guard'],
      ['guard-2', 'Guard 2'],
    ]);
  });

  it('moves a member to another place', () => {
    const party = addMembers(newParty('P'), [adHocMember('A'), adHocMember('B'), adHocMember('C')]);
    expect(moveMember(party, 'c', 0).members.map((m) => m.name)).toEqual(['C', 'A', 'B']);
    expect(moveMember(party, 'a', 2).members.map((m) => m.name)).toEqual(['B', 'C', 'A']);
    expect(moveMember(party, 'a', 0)).toBe(party);
  });

  it('turns a member into an initiative participant', () => {
    const init = { ...newInitiative('Fight'), participants: [] };
    const p = participantFromMember(init, memberFromSheet('mira.json', mira), mira);
    expect(p).toMatchObject({
      id: 'mira',
      name: 'Mira',
      statSheet: 'mira.json',
      sync: true,
      initiative: null,
      dexModifier: 0,
    });
  });

  it('reads the drag data of a member', () => {
    const member = adHocMember('Guard');
    expect(readMemberDrag(JSON.stringify({ party: 'p.json', member }))).toEqual({ party: 'p.json', member });
    expect(readMemberDrag('nope')).toBeNull();
  });

  it('rests synced sheets and the members that track their own values', () => {
    const party: Party = {
      ...newParty('P'),
      members: [
        memberFromSheet('mira.json', mira),
        { ...memberFromSheet('goblin.json', goblin), id: 'goblin', hp: { current: 1, max: 7, temp: 0 } },
        { ...adHocMember('Guard'), id: 'guard', hp: { current: 2, max: 10, temp: 0 } },
      ],
    };
    const short = restMembers(party, { 'mira.json': mira, 'goblin.json': goblin }, 'short');
    expect(short.sheets).toEqual([
      { path: 'mira.json', sheet: { ...mira, resources: [{ ...mira.resources![0], used: 0 }] } },
    ]);
    expect(short.party).toBe(party);
    expect(short.message).toBe('Short rest: Mira (Ki points).');
    const long = restMembers(party, { 'mira.json': mira, 'goblin.json': goblin }, 'long');
    expect(long.party.members.map((m) => m.hp.current)).toEqual([4, 7, 10]);
    expect(long.message).toBe('Long rest: Mira (Ki points, Hit points); Goblin (Hit points); Guard (Hit points).');
  });

  it('rests with the hit dice rolled in the popup', () => {
    const rogue: StatSheet = { ...mira, hitDice: '2d8', hitPoints: { current: 2, max: 20, temp: 0 } };
    const party: Party = { ...newParty('P'), members: [{ ...memberFromSheet('mira.json', rogue), id: 'mira' }] };
    const result = restMembers(party, { 'mira.json': rogue }, 'short', { mira: spendHitDice(rogue, { 8: 1 }) });
    expect(result.sheets[0].sheet.hitDiceUsed).toEqual({ '8': 1 });
    expect(result.sheets[0].sheet.hitPoints.current).toBeGreaterThan(2);
    expect(result.message).toMatch(/^Short rest: Mira \(1 hit dice spent, \+\d+ HP, Ki points\)\.$/);
  });
});
