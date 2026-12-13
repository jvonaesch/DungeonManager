import { beforeEach, describe, expect, it } from 'vitest';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { newTables, type RollTable } from '../../types/tables';
import {
  TABLE_LIBRARY_FILE,
  fromLibraryTable,
  parseTableLibrary,
  searchTables,
  serializeTableLibrary,
  tableSummary,
  toLibraryTable,
  useTableLibrary,
} from './tableLibrary';

const weather: RollTable = {
  id: 'weather',
  name: ' Weather ',
  rows: [
    { id: 'w1', text: 'Sun' },
    { id: 'w2', text: 'Rain' },
    { id: 'w3', text: '[[goblin|Goblin]]' },
  ],
};

let fs: MemoryFs;

beforeEach(async () => {
  localStorage.clear();
  useTableLibrary.setState({ campaign: [], global: [], error: null });
  fs = new MemoryFs('Test', {});
  await useCampaign.getState().openFs(fs, 'folder');
});

describe('random table library', () => {
  it('keeps the name and the row texts, without ids; entries that link to a file keep only their label', () => {
    expect(toLibraryTable(weather)).toEqual({
      name: 'Weather',
      rows: [{ text: 'Sun' }, { text: 'Rain' }, { text: 'Goblin' }],
    });
  });

  it('keeps a die of its own', () => {
    const entry = toLibraryTable({ ...weather, dice: '2d6', outOfRange: 'nearest' });
    expect(entry).toMatchObject({ dice: '2d6', outOfRange: 'nearest' });
    expect(tableSummary(entry)).toBe('2d6 · 3 rows');
    expect(fromLibraryTable(newTables('Random'), entry)).toMatchObject({ dice: '2d6', outOfRange: 'nearest' });
  });

  it('summarises and searches tables by name and rows', () => {
    const loot = { name: 'Loot', rows: [{ text: 'Copper coins' }] };
    expect(tableSummary(toLibraryTable(weather))).toBe('1d3 · 3 rows');
    expect(tableSummary(loot)).toBe('1 row');
    expect(searchTables([toLibraryTable(weather), loot], 'coins').map((t) => t.name)).toEqual(['Loot']);
    expect(searchTables([toLibraryTable(weather), loot], 'weather rain').map((t) => t.name)).toEqual(['Weather']);
  });

  it('reads back what it writes and skips invalid tables', () => {
    const text = serializeTableLibrary([toLibraryTable(weather)]);
    expect(parseTableLibrary(text)).toEqual([toLibraryTable(weather)]);
    expect(parseTableLibrary(JSON.stringify({ version: 1, tables: [{ name: 'Broken' }, weather] }))).toHaveLength(1);
    expect(parseTableLibrary('nope')).toBeNull();
  });

  it('turns a library table into a table of a file with fresh, unique ids', () => {
    const file = { ...newTables('Random'), tables: [weather] };
    const table = fromLibraryTable(file, toLibraryTable(weather));
    expect(table.name).toBe('Weather');
    expect(table.rows.map((r) => r.text)).toEqual(['Sun', 'Rain', 'Goblin']);
    expect(table.id).not.toBe('weather');
    expect(table.dice).toBeUndefined();
    const ids = [...weather.rows, ...table.rows].map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('saves to the campaign file and the global library; using a global table does not copy it', async () => {
    const store = useTableLibrary.getState();
    expect(await store.save('campaign', weather)).toBe(true);
    expect(parseTableLibrary((await fs.readText(TABLE_LIBRARY_FILE)).text)).toEqual([toLibraryTable(weather)]);

    await store.save('global', { name: 'Loot', rows: [{ text: 'Copper' }] });
    expect(useTableLibrary.getState().global.map((t) => t.name)).toEqual(['Loot']);
    const copy = await store.use('global', useTableLibrary.getState().global[0]);
    expect(copy.name).toBe('Loot');
    expect(useTableLibrary.getState().campaign.map((t) => t.name)).toEqual(['Weather']);
  });
});
