import { describe, expect, it } from 'vitest';
import { newTables, type RollTable, type Tables } from '../../types/tables';
import {
  addRowTexts,
  readCardRef,
  unlinkRow,
  addRow,
  addTable,
  copyTable,
  dropTable,
  moveRow,
  moveTable,
  newTable,
  readTableDrag,
  removeRow,
  removeTable,
  insertRows,
  removeMovedTable,
  type TableMove,
  markRowMovedOut,
  markTableMovedOut,
  takeTableMovedOut,
  placeRow,
  readRowDrag,
  rowDropPlace,
  swapRows,
  rowDropIndex,
  takeRowMovedOut,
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

describe('addRowTexts', () => {
  it('appends or inserts one entry per text, with unique ids', () => {
    const file = fileOf(table('a', ['one', 'two']));
    const added = addRowTexts(file, 'a', ['[[aria]]', '[[crew]]']);
    expect(texts(added, 'a')).toEqual(['one', 'two', '[[aria]]', '[[crew]]']);
    expect(new Set(added.tables[0].rows.map((r) => r.id)).size).toBe(4);
    expect(texts(addRowTexts(file, 'a', ['[[y]]'], 1), 'a')).toEqual(['one', '[[y]]', 'two']);
  });
});

describe('dragging rows', () => {
  it('moves a row to the gap it was dropped into, within a table and across tables', () => {
    const file = fileOf(table('a', ['one', 'two', 'three']), table('b', ['x']));
    // Gaps count the rows as shown: dropping "one" into gap 2 puts it between "two" and "three".
    expect(texts(placeRow(file, 'a-0', 'a', 2), 'a')).toEqual(['two', 'one', 'three']);
    expect(texts(placeRow(file, 'a-2', 'a', 0), 'a')).toEqual(['three', 'one', 'two']);
    expect(placeRow(file, 'a-1', 'a', 1)).toBe(file);
    expect(placeRow(file, 'a-1', 'a', 2)).toBe(file);
    const moved = placeRow(file, 'a-1', 'b', 0);
    expect(texts(moved, 'a')).toEqual(['one', 'three']);
    expect(texts(moved, 'b')).toEqual(['two', 'x']);
  });

  it('inserts rows from another file with fresh ids where needed', () => {
    const file = fileOf(table('a', ['one', 'two']));
    const next = insertRows(
      file,
      'a',
      [
        { id: 'a-0', text: 'new' },
        { id: 'other', text: 'kept' },
      ],
      1,
    );
    expect(texts(next, 'a')).toEqual(['one', 'new', 'kept', 'two']);
    expect(next.tables[0].rows[1].id).not.toBe('a-0');
    expect(next.tables[0].rows[2].id).toBe('other');
  });

  it('swaps two rows, also across tables', () => {
    const file = fileOf(table('a', ['one', 'two']), table('b', ['x']));
    const swapped = swapRows(file, 'a-0', 'b-0');
    expect(texts(swapped, 'a')).toEqual(['x', 'two']);
    expect(texts(swapped, 'b')).toEqual(['one']);
    expect(texts(swapRows(file, 'a-0', 'a-1'), 'a')).toEqual(['two', 'one']);
    expect(swapRows(file, 'a-0', 'a-0')).toBe(file);
    expect(swapRows(file, 'a-0', 'missing')).toBe(file);
  });

  it('puts the pointer in a gap near a row edge and on a row in its middle', () => {
    const rows = [
      { top: 0, height: 30 },
      { top: 30, height: 30 },
    ];
    expect(rowDropPlace(rows, 3)).toEqual({ gap: 0 });
    expect(rowDropPlace(rows, 15)).toEqual({ swap: 0 });
    expect(rowDropPlace(rows, 28)).toEqual({ gap: 1 });
    expect(rowDropPlace(rows, 45)).toEqual({ swap: 1 });
    expect(rowDropPlace(rows, 59)).toEqual({ gap: 2 });
    expect(rowDropPlace(rows, 99)).toEqual({ gap: 2 });
    expect(rowDropPlace([], 5)).toEqual({ gap: 0 });
  });

  it('finds the gap under the pointer', () => {
    const rows = [
      { top: 0, height: 20 },
      { top: 20, height: 20 },
    ];
    expect(rowDropIndex(rows, 5)).toBe(0);
    expect(rowDropIndex(rows, 15)).toBe(1);
    expect(rowDropIndex(rows, 35)).toBe(2);
    expect(rowDropIndex([], 10)).toBe(0);
  });

  it('reads row drag data and remembers rows moved into other files once', () => {
    const data = { file: 'a.json', table: 'a', row: { id: 'r', text: 'x' } };
    expect(readRowDrag(JSON.stringify(data))).toEqual(data);
    expect(readRowDrag(JSON.stringify({ file: 'a.json', table: 'a' }))).toBeNull();
    expect(readRowDrag('nope')).toBeNull();
    markRowMovedOut('a.json', 'r');
    expect(takeRowMovedOut('b.json', 'r')).toBe(false);
    expect(takeRowMovedOut('a.json', 'r')).toBe(true);
    expect(takeRowMovedOut('a.json', 'r')).toBe(false);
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

describe('entries that link to tables', () => {
  const file = (): Tables => ({
    ...newTables('T'),
    tables: [
      {
        ...table('a', ['x']),
        rows: [
          { id: 'r1', text: '[[#Bees|the bees]]' },
          { id: 'r2', text: 'plain' },
        ],
      },
      { ...table('b', ['p']), name: 'Bees' },
    ],
  });

  it('turns entries back into plain ones when their table is removed', () => {
    const removed = removeTable(file(), 'b');
    expect(texts(removed, 'a')).toEqual(['the bees', 'plain']);
    // Links to a same-named table of another file are not touched.
    const other = fileOf(
      { ...table('q'), rows: [{ id: 'r', text: '[[Other#Bees]]' }] },
      { ...table('b'), name: 'Bees' },
    );
    expect(texts(removeTable(other, 'b'), 'q')).toEqual(['[[Other#Bees]]']);
  });

  it('removes a link entry', () => {
    expect(texts(unlinkRow(file(), 'a', 'r1', ''), 'a')).toEqual(['the bees', 'plain']);
    expect(unlinkRow(file(), 'a', 'r2', 'x').tables[0].rows[1].text).toBe('plain');
  });

  it('writes links to other files into the entries of a copied or inserted table', () => {
    const rows = [
      { id: 'r1', text: '[[#Bees|the bees]]' },
      { id: 'r2', text: '[[Elsewhere#Wasps|wasps]]' },
      { id: 'r3', text: 'plain' },
    ];
    const moved: RollTable = { ...table('t1'), rows };
    const qualified = copyTable(newTables('B'), moved, { path: 'a.json', into: 'b.json', ref: 'Source' });
    expect(qualified.rows.map((r) => r.text)).toEqual([
      '[[Source#Bees|the bees]]',
      '[[Elsewhere#Wasps|wasps]]',
      'plain',
    ]);
    // Without a name for the file it left, the link can't be written and the entry is plain.
    expect(copyTable(newTables('B'), moved, { path: 'a.json', into: 'b.json' }).rows[0].text).toBe('the bees');
    // A duplicate in the same file keeps its links.
    expect(copyTable(newTables('B'), moved).rows[0].text).toBe('[[#Bees|the bees]]');
    const target = fileOf(table('x'));
    expect(texts(insertRows(target, 'x', [rows[0]], 0, 'Source'), 'x')).toEqual(['[[Source#Bees|the bees]]']);
    expect(texts(insertRows(target, 'x', [rows[0]], 0), 'x')).toEqual(['[[#Bees|the bees]]']);
  });

  it('drops the fields old files linked with when copying and inserting', () => {
    const old = { id: 'r', text: 'Goblin', file: 'goblin.json', card: 'c', table: 't', tableFile: 'f.json' };
    const next = insertRows(fileOf(table('x')), 'x', [old], 0);
    expect(next.tables[0].rows[0]).toEqual({ id: 'r', text: 'Goblin' });
  });
});

const move: TableMove = { from: { file: 'a.json', id: 't1' }, to: { file: 'b.json', id: 't9' } };

describe('tables moved into another file', () => {
  it('is reported once, for the file and table it was marked for', () => {
    markTableMovedOut(move);
    expect(takeTableMovedOut('b.json', 't1')).toBeNull();
    expect(takeTableMovedOut('a.json', 't1')).toEqual(move);
    expect(takeTableMovedOut('a.json', 't1')).toBeNull();
  });

  it('removes the moved table from its file; entries that linked to it now link into the target', () => {
    const f = fileOf(table('t1', ['x']), { ...table('q'), rows: [{ id: 'r', text: '[[#T1|the table]]' }] });
    const next = removeMovedTable(f, move, 'Target');
    expect(ids(next)).toEqual(['q']);
    expect(texts(next, 'q')).toEqual(['[[Target#T1|the table]]']);
    expect(texts(removeMovedTable(f, move), 'q')).toEqual(['the table']);
  });
});

describe('entries that link to cards', () => {
  const ref = { file: 'cards/odds.json', id: 'spell-1', name: 'Fireball', focus: true };

  it('reads card and spell drags and ignores anything else', () => {
    const card = JSON.stringify({ file: 'cards/odds.json', card: { id: 'spell-1', name: 'Fireball' } });
    expect(readCardRef(card, 'card')).toEqual(ref);
    expect(readCardRef(JSON.stringify({ file: 'l.json', spell: { id: 's', name: 'Bolt' } }), 'spell')).toEqual({
      file: 'l.json',
      id: 's',
      name: 'Bolt',
      focus: false,
    });
    expect(readCardRef(card, 'spell')).toBeNull();
    expect(readCardRef('{', 'card')).toBeNull();
  });
});
