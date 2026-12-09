import { beforeEach, describe, expect, it } from 'vitest';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { newStatSheet, type StatSheet } from '../../types/statSheet';
import {
  SHEET_LIBRARY_FILE,
  parseSheetLibrary,
  searchSheets,
  serializeSheetLibrary,
  sheetSummary,
  toLibrarySheet,
  useSheetLibrary,
} from './sheetLibrary';

const goblin: StatSheet = {
  ...newStatSheet('Goblin'),
  kind: 'creature',
  challengeRating: '1/4',
  race: 'Goblinoid',
  hitPoints: { current: 3, max: 7, temp: 2 },
  portrait: 'portraits/goblin.png',
  statusEffects: ['Poisoned'],
  concentration: 'Bless',
  deathSaves: { successes: 1, failures: 2 },
  inspiration: true,
  spellcasting: { ability: 'int', slots: [{ level: 1, max: 2, used: 2 }], spells: [] },
  resources: [{ name: 'Nimble Escape', max: 1, used: 1, recharge: 'turn' }],
  features: [{ name: 'Nimble Escape', description: 'Disengage or Hide as a bonus action.' }],
};

let fs: MemoryFs;

beforeEach(async () => {
  localStorage.clear();
  useSheetLibrary.setState({ campaign: [], global: [], error: null });
  fs = new MemoryFs('Test', {});
  await useCampaign.getState().openFs(fs, 'folder');
});

describe('stat sheet library', () => {
  it('stores a sheet as a template: play state reset, portrait dropped', () => {
    const template = toLibrarySheet({ ...goblin, name: ' Goblin ' });
    expect(template).toMatchObject({
      name: 'Goblin',
      hitPoints: { current: 7, max: 7, temp: 0 },
      statusEffects: [],
      concentration: null,
      spellcasting: { slots: [{ level: 1, max: 2, used: 0 }] },
      resources: [{ name: 'Nimble Escape', max: 1, used: 0, recharge: 'turn' }],
      features: goblin.features,
      challengeRating: '1/4',
    });
    expect(template).not.toHaveProperty('portrait');
    expect(template).not.toHaveProperty('deathSaves');
    expect(template).not.toHaveProperty('inspiration');
    // The sheet itself is not changed.
    expect(goblin.hitPoints.current).toBe(3);
  });

  it('summarises and searches sheets', () => {
    const aria = { ...newStatSheet('Aria'), race: 'Elf', classes: [{ name: 'Ranger', level: 3 }] };
    expect(sheetSummary(goblin)).toBe('Creature · CR 1/4 · Goblinoid');
    expect(sheetSummary(aria)).toBe('Character · Level 3 · Elf');
    expect(searchSheets([goblin, aria], 'ranger').map((s) => s.name)).toEqual(['Aria']);
    expect(searchSheets([goblin, aria], 'creature cr').map((s) => s.name)).toEqual(['Goblin']);
  });

  it('reads back what it writes and skips invalid sheets', () => {
    const text = serializeSheetLibrary([goblin]);
    expect(parseSheetLibrary(text)).toEqual([toLibrarySheet(goblin)]);
    expect(parseSheetLibrary(JSON.stringify({ version: 1, sheets: [{ name: 'Broken' }, goblin] }))).toHaveLength(1);
    expect(parseSheetLibrary('nope')).toBeNull();
  });

  it('saves to the campaign file and the global library; using a global sheet does not copy it', async () => {
    const store = useSheetLibrary.getState();
    expect(await store.save('campaign', goblin)).toBe(true);
    expect(parseSheetLibrary((await fs.readText(SHEET_LIBRARY_FILE)).text)).toEqual([toLibrarySheet(goblin)]);

    const aria = newStatSheet('Aria');
    await store.save('global', aria);
    expect(useSheetLibrary.getState().global.map((s) => s.name)).toEqual(['Aria']);
    const copy = await store.use('global', useSheetLibrary.getState().global[0]);
    expect(copy.name).toBe('Aria');
    expect(useSheetLibrary.getState().campaign.map((s) => s.name)).toEqual(['Goblin']);
  });
});
