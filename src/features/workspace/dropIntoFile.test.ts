import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useCampaign } from '../campaign/campaignStore';
import { useDocuments } from '../documents/documentStore';
import { newStatSheet } from '../../types/statSheet';
import { newParty } from '../../types/party';
import { newCardIndex } from '../../types/cardIndex';
import { newInitiative } from '../../types/initiative';
import { serializeDataFile } from '../../types/dataFile';
import { adHocMember } from '../party/partyMembers';
import { newSpellList } from '../../types/spellList';
import { newTables } from '../../types/tables';
import { useSheetDropRequest } from '../library/sheetDrop';
import { useSheetLibrary } from '../library/sheetLibrary';
import { dropIntoFile, readDropPayload, sidebarFileType } from './dropIntoFile';
import { useSettings } from '../settings/settingsStore';
import { DRAG_TYPE } from '../campaign/actions';
import { MEMBER_DRAG_TYPE } from '../party/partyMembers';

const ARIA = 'characters/aria.json';
const GOBLIN = 'creatures/goblin.json';
const PARTY = 'parties/heroes.json';
const AMBUSH = 'encounters/ambush.json';
const INDEX = 'indexes/cards.json';
const SPELLS = 'lists/spells.json';
const TABLES = 'tables/loot.json';
const empty = { features: [], items: [], spells: [], tables: [] };

let fs: MemoryFs;
const read = async (path: string) => JSON.parse((await fs.readText(path)).text);

beforeEach(async () => {
  useDocuments.setState({ docs: {} });
  fs = new MemoryFs('Test', {
    [ARIA]: serializeDataFile({ ...newStatSheet('Aria'), kind: 'character' }),
    [GOBLIN]: serializeDataFile({ ...newStatSheet('Goblin'), kind: 'creature' }),
    [PARTY]: serializeDataFile({ ...newParty('Heroes'), members: [ARIA] }),
    [AMBUSH]: serializeDataFile(newInitiative('Ambush')),
    [INDEX]: serializeDataFile(newCardIndex('Cards')),
    [SPELLS]: serializeDataFile(newSpellList('Spells')),
    [TABLES]: serializeDataFile(newTables('Loot')),
  });
  await useCampaign.getState().openFs(fs, 'folder');
});

describe('dropIntoFile', () => {
  it('adds dropped sheets and parties to an initiative that is not open, and saves it', async () => {
    await dropIntoFile(AMBUSH, { paths: [GOBLIN, PARTY], member: null });
    const init = await read(AMBUSH);
    expect(init.participants.map((p: { name: string }) => p.name)).toEqual(['Goblin', 'Aria']);
    expect(useDocuments.getState().docs[AMBUSH]).toBeUndefined();
  });

  it('adds sheets and member cards to a party, but not the party itself or its own members', async () => {
    const guard = { ...adHocMember('Guard'), id: 'guard' };
    await dropIntoFile(PARTY, { paths: [GOBLIN, PARTY], member: { party: 'parties/others.json', member: guard } });
    const party = await read(PARTY);
    expect(party.members.map((m: { name?: string; statSheet?: string }) => m.statSheet ?? m.name)).toEqual([
      ARIA,
      GOBLIN,
      'Guard',
    ]);
    await dropIntoFile(PARTY, { paths: [], member: { party: PARTY, member: guard } });
    expect((await read(PARTY)).members).toHaveLength(3);
  });

  it('adds any dropped file to a card index as a card (stat cards for sheets), without duplicates', async () => {
    await dropIntoFile(INDEX, { paths: [GOBLIN, PARTY, AMBUSH, INDEX], member: null });
    await dropIntoFile(INDEX, {
      paths: [GOBLIN],
      member: { party: PARTY, member: { ...adHocMember('Aria'), statSheet: ARIA } },
    });
    const index = await read(INDEX);
    expect(index.cards.map((c: { kind: string; file: string }) => [c.kind, c.file])).toEqual([
      ['stat', GOBLIN],
      ['file', PARTY],
      ['file', AMBUSH],
      ['stat', ARIA],
    ]);
    expect(useCampaign.getState().error).toBeNull();
  });

  it('refuses files that are not an initiative or a party', async () => {
    await dropIntoFile(GOBLIN, { paths: [ARIA], member: null });
    expect(useCampaign.getState().error).toMatch(/only be dropped onto an initiative, a party or a card index/);
    expect((await read(GOBLIN)).name).toBe('Goblin');
  });

  it('reads the dragged paths and member from the drag data', () => {
    const data = {
      [DRAG_TYPE]: ARIA,
      [MEMBER_DRAG_TYPE]: JSON.stringify({ party: PARTY, member: adHocMember('Guard') }),
    };
    const payload = readDropPayload({ types: Object.keys(data), getData: (t: string) => data[t as keyof typeof data] });
    expect(payload.paths).toEqual([ARIA]);
    expect(payload.member?.party).toBe(PARTY);
  });

  it('learns the type of sidebar files in the background', async () => {
    expect(sidebarFileType(AMBUSH, 1)).toBeUndefined();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(sidebarFileType(AMBUSH, 1)).toBe('initiative');
  });

  it('adds dragged features, items, spells and tables to a card index as cards', async () => {
    const things = {
      features: [{ name: 'Darkvision', description: '60 ft.' }],
      items: [{ name: 'Rope' }],
      spells: [{ name: 'Fireball', level: 3 }],
      tables: [{ id: 't', name: 'Loot', rows: [{ id: 'r', text: 'Gold' }] }],
    };
    await dropIntoFile(INDEX, { paths: [], member: null, things: things as never });
    const index = await read(INDEX);
    expect(index.cards.map((c: { kind: string; name: string }) => [c.kind, c.name])).toEqual([
      ['feature', 'Darkvision'],
      ['item', 'Rope'],
      ['spell', 'Fireball'],
      ['table', 'Loot'],
    ]);
  });

  it('adds a dragged spell to a spell list, a table to a tables file, and things to a stat sheet', async () => {
    const spell = { name: 'Fireball', level: 3 };
    await dropIntoFile(SPELLS, { paths: [], member: null, things: { ...empty, spells: [spell] } as never });
    expect((await read(SPELLS)).spells.map((s: { name: string }) => s.name)).toEqual(['Fireball']);
    const table = { id: 't', name: 'Loot', rows: [{ id: 'r', text: 'Gold' }] };
    await dropIntoFile(TABLES, { paths: [], member: null, things: { ...empty, tables: [table] } as never });
    expect((await read(TABLES)).tables.map((t: { name: string }) => t.name)).toEqual(['Loot']);
    await dropIntoFile(GOBLIN, {
      paths: [],
      member: null,
      things: {
        features: [{ name: 'Darkvision', description: '' }],
        items: [{ name: 'Rope' }],
        spells: [spell],
        tables: [],
      } as never,
    });
    const sheet = await read(GOBLIN);
    expect(sheet.features.at(-1).name).toBe('Darkvision');
    expect(sheet.equipment.at(-1)).toMatchObject({ name: 'Rope', quantity: 1 });
    expect(sheet.spellcasting.spells.at(-1).name).toBe('Fireball');
  });

  it('takes attacks and proficiency chips from other sheets, and public content by the dragging setting', async () => {
    await dropIntoFile(GOBLIN, {
      paths: [],
      member: null,
      attacks: [{ name: 'Slash', damage: '1d8' } as never],
      tags: [{ file: ARIA, label: 'Proficiencies', item: 'Lute' }],
      from: ARIA,
    });
    const sheet = await read(GOBLIN);
    expect(sheet.attacks.map((a: { name: string }) => a.name)).toContain('Slash');
    expect(sheet.proficiencies).toContain('Lute');
    // Dropped on the sheet it comes from, nothing changes.
    await dropIntoFile(GOBLIN, {
      paths: [],
      member: null,
      attacks: [{ name: 'Again', damage: '1' } as never],
      from: GOBLIN,
    });
    expect((await read(GOBLIN)).attacks.map((a: { name: string }) => a.name)).not.toContain('Again');
    // SRD content follows the setting: stored in the sheet when it says so.
    useSettings.setState({ srdDrop: 'card' });
    await dropIntoFile(GOBLIN, {
      paths: [],
      member: null,
      srd: { kind: 'features', entry: { name: 'Keen Senses', description: 'x' } } as never,
    });
    expect((await read(GOBLIN)).features.map((f: { name: string }) => f.name)).toContain('Keen Senses');
  });

  it('refuses a table dropped onto a spell list', async () => {
    const table = { id: 't', name: 'Loot', rows: [] };
    await dropIntoFile(SPELLS, { paths: [], member: null, things: { ...empty, tables: [table] } as never });
    expect(useCampaign.getState().error).toMatch(/cannot hold/);
  });

  it('asks what a library stat sheet dropped on an initiative or party becomes: a file next to it, or ad hoc', async () => {
    const orc = { ...newStatSheet('Orc'), kind: 'creature' as const };
    const answer = async (choice: 'file' | 'adhoc' | null) => {
      await vi.waitFor(() => expect(useSheetDropRequest.getState().request).not.toBeNull());
      useSheetDropRequest.getState().request!.resolve(choice && { choice, remember: false });
      useSheetDropRequest.setState({ request: null });
    };
    const first = dropIntoFile(AMBUSH, { paths: [], member: null, templates: [orc] });
    await answer('file');
    await first;
    expect(await fs.exists('encounters/Orc.json')).toBe(true);
    expect((await read(AMBUSH)).participants.map((p: { statSheet?: string }) => p.statSheet)).toEqual([
      'encounters/Orc.json',
    ]);
    const second = dropIntoFile(PARTY, { paths: [], member: null, templates: [orc] });
    await answer('adhoc');
    await second;
    expect(await fs.exists('parties/Orc.json')).toBe(false);
    expect((await read(PARTY)).members.at(-1)).toMatchObject({ name: 'Orc' });
    const third = dropIntoFile(AMBUSH, { paths: [], member: null, templates: [orc] });
    await answer(null);
    await third;
    expect((await read(AMBUSH)).participants).toHaveLength(1);
    await dropIntoFile(INDEX, { paths: [], member: null, templates: [orc] });
    expect((await read(INDEX)).cards).toMatchObject([{ kind: 'stat', file: 'indexes/Orc.json' }]);
  });

  it('follows the SRD setting for SRD creatures dropped on an initiative or party', async () => {
    const wolf = { ...newStatSheet('Wolf'), kind: 'creature' as const };
    useSettings.setState({ srdDrop: 'file' });
    await dropIntoFile(AMBUSH, { paths: [], member: null, templates: [wolf], templatesFromSrd: true });
    expect(await fs.exists('encounters/Wolf.json')).toBe(true);
    useSettings.setState({ srdDrop: 'card' });
    await dropIntoFile(PARTY, { paths: [], member: null, templates: [wolf], templatesFromSrd: true });
    expect(await fs.exists('parties/Wolf.json')).toBe(false);
    expect((await read(PARTY)).members.at(-1)).toMatchObject({ name: 'Wolf' });
    expect(useSheetDropRequest.getState().request).toBeNull();
  });

  it('saves SRD creatures to the campaign library and adds copies, from the setting or the popup', async () => {
    const owlbear = { ...newStatSheet('Owlbear'), kind: 'creature' as const };
    useSettings.setState({ srdDrop: 'library' });
    await dropIntoFile(AMBUSH, { paths: [], member: null, templates: [owlbear], templatesFromSrd: true });
    expect(useSheetLibrary.getState().campaign.map((s) => s.name)).toContain('Owlbear');
    expect(await fs.exists('encounters/Owlbear.json')).toBe(false);
    expect((await read(AMBUSH)).participants.at(-1)).toMatchObject({ name: 'Owlbear' });

    // Ask: the popup offers the library too, and *Always do this* sets the setting.
    useSettings.setState({ srdDrop: 'ask' });
    const drop = dropIntoFile(PARTY, { paths: [], member: null, templates: [owlbear], templatesFromSrd: true });
    await vi.waitFor(() => expect(useSheetDropRequest.getState().request?.srd).toBe(true));
    useSheetDropRequest.getState().request!.resolve({ choice: 'adhoc', remember: true });
    useSheetDropRequest.setState({ request: null });
    await drop;
    expect(useSettings.getState().srdDrop).toBe('card');
    expect((await read(PARTY)).members.at(-1)).toMatchObject({ name: 'Owlbear' });
  });

  it('marks dragged SRD creatures as such', () => {
    const sheet = { ...newStatSheet('Wolf'), kind: 'creature' };
    const data = {
      types: ['application/x-dungeon-manager-srd'],
      getData: () => JSON.stringify({ kind: 'monsters', entry: { sheet } }),
    } as unknown as DataTransfer;
    expect(readDropPayload(data)).toMatchObject({ templatesFromSrd: true });
  });
});
