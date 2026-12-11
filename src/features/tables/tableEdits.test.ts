import { describe, expect, it } from 'vitest';
import { newTables, type RollTable, type Tables } from '../../types/tables';
import {
  addFileRows,
  addRow,
  addTable,
  copyTable,
  dropTable,
  linkRow,
  moveRow,
  moveTable,
  newTable,
  readTableDrag,
  removeRow,
  removeTable,
  rowForRoll,
  swapTables,
  updateRow,
  updateTable,
} from './tableEdits';

const table = (id: string, rows: string[] = []): RollTable => ({
  id,
  name: id.toUpperCase(),
  rows: rows.map((text, i) => ({ id: `${id}-${i}`, text })),
});
const fileOf = (...tables: RollTable[]): Tables => ({ ...newTables('Tables'), tables });
const ids = (file: Tables) => file.tables.map((t) => t.id);
const texts = (file: Tables, id: string) => file.tables.find((t) => t.id === id)!.rows.map((r) => r.text);

describe('tables', () => {
  it('adds new empty tables at the bottom with unique ids', () => {
    let file = fileOf(table('a'));
    file = addTable(file);
    file = addTable(file);
    expect(file.tables).toHaveLength(3);
    expect(new Set(ids(file)).size).toBe(3);
    expect(file.tables[2]).toMatchObject({ name: '', rows: [] });
    expect(newTable(file, 'Loot').name).toBe('Loot');
  });

  it('renames, removes, moves and swaps tables', () => {
    const file = fileOf(table('a'), table('b'), table('c'));
    expect(updateTable(file, 'b', { name: 'Bee' }).tables[1].name).toBe('Bee');
    expect(ids(removeTable(file, 'b'))).toEqual(['a', 'c']);
    expect(ids(moveTable(file, 'a', 2))).toEqual(['b', 'c', 'a']);
    expect(ids(moveTable(file, 'c', -5))).toEqual(['c', 'a', 'b']);
    expect(ids(swapTables(file, 'a', 'c'))).toEqual(['c', 'b', 'a']);
    expect(ids(dropTable(file, 'a', 'c', false))).toEqual(['b', 'a', 'c']);
    expect(ids(dropTable(file, 'c', 'a', false))).toEqual(['c', 'a', 'b']);
    expect(ids(dropTable(file, 'a', 'b', true))).toEqual(['b', 'a', 'c']);
    expect(dropTable(file, 'a', 'a', true)).toBe(file);
  });

  it('copies a table from another file with fresh ids', () => {
    const file = fileOf(table('a', ['x']));
    const copy = copyTable(file, table('a', ['x', 'y']));
    expect(copy.id).not.toBe('a');
    expect(copy.rows.map((r) => r.text)).toEqual(['x', 'y']);
    expect(copy.rows.map((r) => r.id)).not.toContain('a-0');
  });
});

describe('rows', () => {
  it('inserts empty rows before, after and at the bottom', () => {
    let file = fileOf(table('a', ['one', 'two']));
    const bottom = addRow(file, 'a', 2);
    file = bottom.file;
    expect(texts(file, 'a')).toEqual(['one', 'two', '']);
    file = updateRow(file, 'a', bottom.rowId, 'three');
    file = addRow(file, 'a', 0).file;
    file = updateRow(file, 'a', file.tables[0].rows[0].id, 'zero');
    expect(texts(file, 'a')).toEqual(['zero', 'one', 'two', 'three']);
    const middle = addRow(file, 'a', 2);
    expect(texts(middle.file, 'a')).toEqual(['zero', 'one', '', 'two', 'three']);
    expect(new Set(middle.file.tables[0].rows.map((r) => r.id)).size).toBe(5);
  });

  it('removes and moves rows within their table only', () => {
    const file = fileOf(table('a', ['one', 'two', 'three']), table('b', ['one']));
    expect(texts(removeRow(file, 'a', 'a-1'), 'a')).toEqual(['one', 'three']);
    expect(texts(moveRow(file, 'a', 'a-0', 1), 'a')).toEqual(['two', 'one', 'three']);
    expect(texts(moveRow(file, 'a', 'a-0', -1), 'a')).toEqual(['one', 'two', 'three']);
    expect(texts(removeRow(file, 'a', 'a-1'), 'b')).toEqual(['one']);
  });
});

describe('addFileRows', () => {
  it('appends or inserts one named entry per file', () => {
    const file = fileOf(table('a', ['one', 'two']));
    const name = (p: string) => p.replace(/^.*\//, '').replace(/\.json$/, '');
    const added = addFileRows(file, 'a', ['characters/aria.json', 'parties/crew.json'], name);
    expect(added.tables[0].rows.slice(2).map((r) => [r.text, r.file])).toEqual([
      ['aria', 'characters/aria.json'],
      ['crew', 'parties/crew.json'],
    ]);
    expect(new Set(added.tables[0].rows.map((r) => r.id)).size).toBe(4);
    expect(texts(addFileRows(file, 'a', ['x/y.json'], name, 1), 'a')).toEqual(['one', 'y', 'two']);
  });
});

describe('linkRow', () => {
  it('links an entry to a file and names it only when it is empty', () => {
    const file = fileOf(table('a', ['Goblin boss', '']));
    const linked = linkRow(linkRow(file, 'a', 'a-0', 'goblin.json', 'goblin'), 'a', 'a-1', 'crew.json', 'crew');
    expect(linked.tables[0].rows.map((r) => [r.text, r.file])).toEqual([
      ['Goblin boss', 'goblin.json'],
      ['crew', 'crew.json'],
    ]);
  });
});

describe('rowForRoll', () => {
  it('maps a 1dn roll to its row and clamps totals outside the table', () => {
    const t = table('a', ['one', 'two', 'three']);
    expect(rowForRoll(t, 1)).toBe(0);
    expect(rowForRoll(t, 3)).toBe(2);
    expect(rowForRoll(t, 7)).toBe(2);
    expect(rowForRoll(t, -1)).toBe(0);
    expect(rowForRoll(table('empty'), 1)).toBeNull();
  });
});

describe('readTableDrag', () => {
  it('reads table drag data and ignores anything else', () => {
    const data = { file: 'tables/loot.json', table: table('a', ['x']) };
    expect(readTableDrag(JSON.stringify(data))).toEqual(data);
    expect(readTableDrag('{')).toBeNull();
    expect(readTableDrag(JSON.stringify({ file: 'x' }))).toBeNull();
  });
});
