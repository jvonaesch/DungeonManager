import { describe, expect, it } from 'vitest';
import { newTables, type RollTable, type Tables } from '../../types/tables';
import {
  addFileRows,
  addCardRow,
  linkRowToCard,
  readCardRef,
  unlinkRow,
  addRow,
  addTableRow,
  leadsTo,
  addTable,
  copyTable,
  dropTable,
  linkRow,
  linkRowToTable,
  moveRow,
  moveTable,
  newTable,
  readTableDrag,
  removeRow,
  removeTable,
  insertRows,
  addRemoteTableRow,
  linkRowToRemoteTable,
  removeMovedTable,
  retargetTableLinks,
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

describe('linkRowToTable', () => {
  it('links an entry to a table, replacing a file link, and refuses cycles', () => {
    const file = fileOf(table('a', ['x', '']), table('b', ['y']));
    const linked = linkRowToTable(file, 'a', 'a-1', 'b');
    expect(linked.tables[0].rows[0]).toEqual({ id: 'a-0', text: 'x' });
    expect(linked.tables[0].rows[1]).toMatchObject({ text: file.tables[1].name, table: 'b' });
    expect(linkRowToTable(linked, 'b', 'b-0', 'a')).toBe(linked);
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

describe('entries that stand for tables', () => {
  const file = (): Tables => ({
    ...newTables('T'),
    tables: [table('a', ['x', 'y']), { ...table('b', ['p']), name: 'Bees' }, table('c')],
  });

  it('adds an entry named after the table, at the bottom or at an index', () => {
    const added = addTableRow(file(), 'a', 'b');
    expect(added.tables[0].rows.map((r) => [r.text, r.table])).toEqual([
      ['x', undefined],
      ['y', undefined],
      ['Bees', 'b'],
    ]);
    expect(addTableRow(file(), 'a', 'b', 0).tables[0].rows[0].table).toBe('b');
  });

  it('refuses entries that would roll a table on itself, also through other tables', () => {
    const f = file();
    expect(addTableRow(f, 'a', 'a')).toBe(f);
    const ab = addTableRow(f, 'a', 'b');
    expect(addTableRow(ab, 'b', 'a')).toBe(ab);
    expect(leadsTo(ab, 'a', 'b')).toBe(true);
    expect(leadsTo(ab, 'b', 'a')).toBe(false);
  });

  it('turns entries back into plain ones when their table is removed, and drops links when copying to another file', () => {
    const ab = addTableRow(file(), 'a', 'b');
    const removed = removeTable(ab, 'b');
    expect(removed.tables[0].rows[2]).toEqual(expect.objectContaining({ text: 'Bees' }));
    expect(removed.tables[0].rows[2].table).toBeUndefined();
    expect(copyTable(newTables('Other'), ab.tables[0]).rows[2].table).toBeUndefined();
    expect(insertRows(newTables('Other'), 'x', [ab.tables[0].rows[2]], 0)).toBeDefined();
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

  it('keeps the links of the moved table, pointing back into the file it came from', () => {
    const moved: RollTable = {
      ...table('t1'),
      rows: [
        { id: 'r1', text: 'same file', table: 'other' },
        { id: 'r2', text: 'far away', table: 'x', tableFile: 'c.json' },
        { id: 'r3', text: 'into target', table: 'y', tableFile: 'b.json' },
      ],
    };
    const copy = copyTable(newTables('B'), moved, { path: 'a.json', into: 'b.json' });
    expect(copy.rows.map((r) => [r.table, r.tableFile])).toEqual([
      ['other', 'a.json'],
      ['x', 'c.json'],
      ['y', undefined],
    ]);
    expect(copyTable(newTables('B'), moved).rows.every((r) => !r.table && !r.tableFile)).toBe(true);
  });

  it('adds and sets entries that link to a table of another file', () => {
    const f = fileOf(table('a', ['x', 'y']));
    const remote = { file: 'c.json', id: 'z', name: 'Zed' };
    expect(addRemoteTableRow(f, 'a', remote).tables[0].rows[2]).toMatchObject({
      text: 'Zed',
      table: 'z',
      tableFile: 'c.json',
    });
    expect(linkRowToRemoteTable(f, 'a', 'a-0', remote).tables[0].rows[0]).toMatchObject({
      text: 'x',
      table: 'z',
      tableFile: 'c.json',
    });
  });

  it('points entries in the source, the target and other files at the new place', () => {
    const link = (extra: object) => ({ id: 'r', text: 'l', table: 't1', ...extra });
    const withRow = (row: object): Tables => fileOf({ ...table('q'), rows: [row as never] });
    // In the file the table left: a plain link becomes a link into the target.
    expect(retargetTableLinks(withRow(link({})), 'a.json', move)!.tables[0].rows[0]).toMatchObject({
      table: 't9',
      tableFile: 'b.json',
    });
    // In another file: a link into the source follows.
    expect(retargetTableLinks(withRow(link({ tableFile: 'a.json' })), 'c.json', move)!.tables[0].rows[0]).toMatchObject(
      {
        table: 't9',
        tableFile: 'b.json',
      },
    );
    // In the target: the link becomes a plain one.
    const inTarget = retargetTableLinks(withRow(link({ tableFile: 'a.json' })), 'b.json', move)!.tables[0].rows[0];
    expect(inTarget.table).toBe('t9');
    expect(inTarget.tableFile).toBeUndefined();
    // Same id in another file, or links to other tables, are left alone.
    expect(retargetTableLinks(withRow(link({})), 'c.json', move)).toBeNull();
    expect(retargetTableLinks(withRow(link({ table: 'zz', tableFile: 'a.json' })), 'c.json', move)).toBeNull();
  });

  it('removes the moved table from its file without unlinking the entries that stood for it', () => {
    const f = fileOf(table('t1', ['x']), { ...table('q'), rows: [{ id: 'r', text: 'l', table: 't1' }] });
    const next = removeMovedTable(f, 'a.json', move);
    expect(ids(next)).toEqual(['q']);
    expect(next.tables[0].rows[0]).toMatchObject({ table: 't9', tableFile: 'b.json' });
  });

  it('keeps entries that link to a same-named table of another file when a table is removed', () => {
    const f = fileOf(table('t1'), { ...table('q'), rows: [{ id: 'r', text: 'l', table: 't1', tableFile: 'c.json' }] });
    expect(removeTable(f, 't1').tables[0].rows[0].table).toBe('t1');
  });
});

describe('entries that stand for cards', () => {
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

  it('adds an entry with the file and card, or links a plain entry and unlinks it again', () => {
    const file = fileOf(table('a', ['x', '']));
    const added = addCardRow(file, 'a', ref, 1);
    expect(added.tables[0].rows[1]).toMatchObject({ text: 'Fireball', file: 'cards/odds.json', card: 'spell-1' });
    const linked = linkRowToCard(file, 'a', 'a-1', ref);
    expect(linked.tables[0].rows[1]).toMatchObject({ text: 'Fireball', file: 'cards/odds.json', card: 'spell-1' });
    const plain = unlinkRow(linked, 'a', 'a-1', 'Fireball').tables[0].rows[1];
    expect(plain.file).toBeUndefined();
    expect(plain.card).toBeUndefined();
    // A file link replaces the card link; a spell list entry links the file only.
    expect(linkRow(linked, 'a', 'a-1', 'other.md', 'Other').tables[0].rows[1].card).toBeUndefined();
    expect(addCardRow(file, 'a', { ...ref, focus: false }).tables[0].rows[2].card).toBeUndefined();
  });
});
