import { describe, expect, it } from 'vitest';
import type { RollTable } from '../../types/tables';
import type { LibraryTable } from '../library/tableLibrary';
import { libraryTableLink, linkedTable, makeTableLookup, resolveTable, setTableSync, unlinkTable } from './tableLinks';

const entry = {
  name: 'Weather',
  dice: '1d4',
  rows: [{ text: 'Sun' }, { text: 'Rain' }, { text: 'Fog' }, { text: 'Snow' }],
} as LibraryTable;
const lookup = makeTableLookup([entry]);
const own: RollTable = { id: 't1', name: 'Old', rows: [{ id: 'a', text: 'x' }], link: libraryTableLink('Weather') };

describe('table links', () => {
  it('shows the source of a synced table', () => {
    const shown = resolveTable(own, lookup);
    expect(shown.name).toBe('Weather');
    expect(shown.dice).toBe('1d4');
    expect(shown.rows.map((r) => r.text)).toEqual(['Sun', 'Rain', 'Fog', 'Snow']);
    expect(shown.rows[0].id).toBe('t1-r1');
  });

  it('keeps the own copy when the source is missing or sync is off', () => {
    expect(resolveTable(own, makeTableLookup([]))).toBe(own);
    const off = { ...own, link: { library: 'Weather' } };
    expect(resolveTable(off, lookup)).toBe(off);
  });

  it('links a table to an entry with a copy of its content', () => {
    const next = linkedTable({ id: 't2', name: 'x', rows: [] } as RollTable, entry, 'global');
    expect(next.link).toEqual({ global: 'Weather', sync: true });
    expect(next.rows).toHaveLength(4);
  });

  it('turning sync off or unlinking keeps what is shown', () => {
    const off = setTableSync(own, false, lookup);
    expect(off.link).toEqual({ library: 'Weather' });
    expect(off.name).toBe('Weather');
    const free = unlinkTable(own, lookup);
    expect(free.link).toBeUndefined();
    expect(free.rows).toHaveLength(4);
  });
});
