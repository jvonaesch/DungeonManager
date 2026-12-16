import { describe, expect, it } from 'vitest';
import {
  cellsAsTabs,
  clearCells,
  escapeCell,
  insertColumn,
  insertRow,
  insertTableChange,
  newTable,
  parseGrid,
  parseTableSource,
  pasteGrid,
  rectBetween,
  rawOffset,
  removeColumn,
  removeRow,
  serializeTable,
  setAlign,
  setCell,
  splitRow,
  subTable,
} from './tableEdit';

const SRC = '| Name | Level |\n| :--- | ---: |\n| Aria | 3 |\n| Bob | 5 |';

describe('table parsing', () => {
  it('splits cells and keeps escaped pipes', () => {
    expect(splitRow('| a | b \\| c |  |')).toEqual(['a', 'b \\| c', '']);
    expect(splitRow('a | b')).toEqual(['a', 'b']);
  });

  it('parses head, alignment and rows', () => {
    const t = parseTableSource(SRC)!;
    expect(t.head).toEqual(['Name', 'Level']);
    expect(t.align).toEqual(['left', 'right']);
    expect(t.rows).toEqual([
      ['Aria', '3'],
      ['Bob', '5'],
    ]);
    expect(serializeTable(t)).toBe(SRC.replace(':---', ':---').replace('---:', '---:'));
  });

  it('pads short rows and rejects non-tables', () => {
    expect(parseTableSource('| a | b |\n|---|---|\n| x |')!.rows).toEqual([['x', '']]);
    expect(parseTableSource('just text')).toBeNull();
  });

  it('escapes typed pipes and line breaks', () => {
    expect(escapeCell(' a | b\nc ')).toBe('a \\| b c');
    expect(escapeCell('already \\| escaped')).toBe('already \\| escaped');
  });
});

describe('table operations', () => {
  const t = parseTableSource(SRC)!;

  it('edits cells and the header', () => {
    expect(setCell(t, 0, 1, '4').rows[0]).toEqual(['Aria', '4']);
    expect(setCell(t, -1, 0, 'Who').head[0]).toBe('Who');
  });

  it('adds and removes rows', () => {
    expect(insertRow(t, 1).rows.map((r) => r[0])).toEqual(['Aria', '', 'Bob']);
    expect(insertRow(t, 99).rows).toHaveLength(3);
    expect(removeRow(t, 0).rows.map((r) => r[0])).toEqual(['Bob']);
    expect(removeRow(t, -1)).toBe(t);
  });

  it('adds and removes columns, keeping alignment', () => {
    const wide = insertColumn(t, 1);
    expect(wide.head).toEqual(['Name', 'Column 3', 'Level']);
    expect(wide.align).toEqual(['left', null, 'right']);
    expect(wide.rows[0]).toEqual(['Aria', '', '3']);
    expect(removeColumn(t, 0).head).toEqual(['Level']);
    const one = removeColumn(t, 0);
    expect(removeColumn(one, 0)).toBe(one);
  });

  it('sets alignment', () => {
    expect(serializeTable(setAlign(t, 0, 'center')).split('\n')[1]).toBe('| :---: | ---: |');
  });
});

describe('insertTableChange', () => {
  const apply = (doc: string, pos: number) => {
    const c = insertTableChange(doc, pos, newTable(2, 1));
    return { out: doc.slice(0, c.from) + c.insert + doc.slice(c.to), ...c };
  };
  const TABLE = '| Column 1 | Column 2 |\n| --- | --- |\n|  |  |';

  it('fills an empty document', () => {
    const r = apply('', 0);
    expect(r.out).toBe(TABLE + '\n');
    expect(r.tableFrom).toBe(0);
    expect(r.cursor).toBe(r.out.length);
  });

  it('starts a new paragraph below a text line', () => {
    const r = apply('Intro\nNext', 3);
    expect(r.out).toBe('Intro\n\n' + TABLE + '\n\nNext');
    expect(r.out.slice(r.tableFrom).startsWith('| Column 1')).toBe(true);
  });

  it('goes below a table when the position is on one of its lines, never into its middle', () => {
    const first = '| A | B |\n| --- | --- |\n| 1 | 2 |\n| 3 | 4 |';
    for (const at of [3, first.indexOf('| 1'), first.indexOf('| 3') + 2, first.length]) {
      const r = apply(first + '\n\nAfter', at);
      expect(r.out).toBe(first + '\n\n' + TABLE + '\n\n\nAfter'.slice(1));
      expect(parseTableSource(first)!.rows).toHaveLength(2);
    }
  });

  it('keeps two tables apart when one is added right after another', () => {
    const first = '| A | B |\n| --- | --- |\n| 1 | 2 |';
    const once = apply(first, first.length);
    const twice = apply(once.out, once.out.indexOf('| Column 1'));
    expect(twice.out).toBe(first + '\n\n' + TABLE + '\n\n' + TABLE + '\n');
    // Every table line block is separated from the next by an empty line.
    expect(twice.out.split('\n\n')).toHaveLength(3);
  });

  it('uses an empty line as it is', () => {
    const r = apply('Intro\n\nOutro', 6);
    expect(r.out).toBe('Intro\n\n' + TABLE + '\n\nOutro');
  });
});

describe('rawOffset', () => {
  it('maps a click in the drawn text to the markdown', () => {
    expect(rawOffset('Aria', 'Aria', 2)).toBe(2);
    expect(rawOffset('**Aria**', 'Aria', 2)).toBe(4);
    expect(rawOffset('**Aria**', 'Aria', 0)).toBe(0);
    expect(rawOffset('a \\| b', 'a | b', 3)).toBe(4);
    expect(rawOffset('abc', 'xyz', 2)).toBe(3);
  });
});

describe('selecting several cells', () => {
  const t = parseTableSource(
    '| A | B | C |\n| --- | :---: | --- |\n| a1 | b1 | c1 |\n| a2 | b2 | c2 |\n| a3 | b3 | c3 |',
  )!;

  it('makes a rectangle whichever corner comes first', () => {
    expect(rectBetween({ row: 2, col: 2 }, { row: 0, col: 1 })).toEqual({ r0: 0, r1: 2, c0: 1, c1: 2 });
  });

  it('clears the cells and keeps the shape', () => {
    const cleared = clearCells(t, rectBetween({ row: -1, col: 0 }, { row: 0, col: 1 }));
    expect(cleared.head).toEqual(['', '', 'C']);
    expect(cleared.rows[0]).toEqual(['', '', 'c1']);
    expect(cleared.rows[1]).toEqual(['a2', 'b2', 'c2']);
    expect(cleared.rows).toHaveLength(3);
  });

  it('copies a sub-table with its own header and the alignment of its columns', () => {
    expect(subTable(t, rectBetween({ row: 0, col: 1 }, { row: 1, col: 2 }))).toBe(
      '| b1 | c1 |\n| :---: | --- |\n| b2 | c2 |',
    );
    expect(cellsAsTabs(t, rectBetween({ row: -1, col: 0 }, { row: 0, col: 1 }))).toBe('A\tB\na1\tb1');
  });

  it('pastes markdown or tab separated cells, adding rows when needed', () => {
    expect(parseGrid('| x | y |\n| --- | --- |\n| 1 | 2 |')).toEqual([
      ['x', 'y'],
      ['1', '2'],
    ]);
    expect(parseGrid('p\tq\nr\ts\n')).toEqual([
      ['p', 'q'],
      ['r', 's'],
    ]);
    expect(parseGrid('just text')).toBeNull();
    const pasted = pasteGrid(t, 2, 1, [
      ['x', 'y', 'dropped'],
      ['z', 'w', 'dropped'],
    ]);
    expect(pasted.rows[2]).toEqual(['a3', 'x', 'y']);
    expect(pasted.rows[3]).toEqual(['', 'z', 'w']);
  });
});

describe('pipes inside links', () => {
  it('does not split a cell at the | of a [[link|text]]', async () => {
    const { splitRow } = await import('./tableEdit');
    expect(splitRow('| a | b ([[x|X]], [[y|Y]]) |')).toEqual(['a', 'b ([[x|X]], [[y|Y]])']);
    const { parseMarkdown } = await import('./markdown');
    const table = parseMarkdown('| W | Where |\n| - | - |\n| heroes | [[p]] ([[a|Aria]]) |').find(
      (b) => b.type === 'table',
    );
    expect(table && 'rows' in table ? table.rows[0] : null).toHaveLength(2);
  });
});

describe('separatedPaste', () => {
  it('puts an empty line between a pasted table and the table it follows or precedes', async () => {
    const { Text } = await import('@codemirror/state');
    const { separatedPaste } = await import('./tableField');
    const table = '| a | b |\n| - | - |\n| 1 | 2 |';
    const doc = Text.of(['| x | y |', '| - | - |', '| 1 | 2 |']);
    // Cursor at the end of the last table line: below the table, with a blank line between.
    expect(separatedPaste(doc, doc.length, doc.length, table)).toBe('\n\n' + table);
    // Cursor on an empty line directly below the table.
    const below = Text.of(['| x | y |', '']);
    expect(separatedPaste(below, below.length, below.length, table)).toBe('\n' + table);
    // Plain text and paragraphs are left alone.
    expect(separatedPaste(doc, doc.length, doc.length, 'just text')).toBe('just text');
    const para = Text.of(['Hello', '']);
    expect(separatedPaste(para, para.length, para.length, table)).toBe(table);
  });
});

describe('deleteCells', () => {
  const t = {
    head: ['A', 'B', 'C'],
    align: [null, null, null] as (null | 'left' | 'center' | 'right')[],
    rows: [
      ['1', '2', '3'],
      ['4', '5', '6'],
      ['7', '8', '9'],
    ],
  };
  it('removes whole rows, whole columns and the whole table, and only empties other selections', async () => {
    const { deleteCells, deleteKind } = await import('./tableEdit');
    expect(deleteKind(t, { r0: 1, r1: 1, c0: 0, c1: 2 })).toBe('rows');
    expect(deleteCells(t, { r0: 0, r1: 1, c0: 0, c1: 2 })?.rows).toEqual([['7', '8', '9']]);
    // Header + first row: the header is emptied, the row removed.
    const withHeader = deleteCells(t, { r0: -1, r1: 0, c0: 0, c1: 2 });
    expect(withHeader?.head).toEqual(['', '', '']);
    expect(withHeader?.rows).toHaveLength(2);
    expect(deleteCells(t, { r0: -1, r1: 2, c0: 1, c1: 1 })).toMatchObject({
      head: ['A', 'C'],
      rows: [
        ['1', '3'],
        ['4', '6'],
        ['7', '9'],
      ],
    });
    expect(deleteCells(t, { r0: -1, r1: 2, c0: 0, c1: 2 })).toBeNull();
    expect(deleteCells(t, { r0: 0, r1: 1, c0: 0, c1: 1 })?.rows[0]).toEqual(['', '', '3']);
  });
});

describe('outsideTableInsert', () => {
  it('puts text typed or pasted at the edges of a table above or below it', async () => {
    const { Text } = await import('@codemirror/state');
    const { outsideTableInsert } = await import('./tableField');
    const doc = Text.of(['| a |', '| - |', '| 1 |', '', 'next']);
    const tables = [{ from: 0, to: 17 }];
    expect(outsideTableInsert(doc, tables, 0, 'X')).toEqual({ from: 0, insert: 'X\n\n' });
    expect(outsideTableInsert(doc, tables, 17, 'X')).toEqual({ from: 18, insert: '\nX' });
    const glued = Text.of(['| a |', '| - |', '| 1 |', 'next']);
    expect(outsideTableInsert(glued, [{ from: 0, to: 17 }], 17, 'X')).toEqual({ from: 18, insert: '\nX\n\n' });
    expect(outsideTableInsert(Text.of(['| a |', '| - |', '| 1 |']), [{ from: 0, to: 17 }], 17, 'X')).toEqual({
      from: 17,
      insert: '\n\nX',
    });
    // A pasted table is left to `separatedPaste`; other positions are not touched.
    expect(outsideTableInsert(doc, tables, 17, '| t |')).toBeNull();
    expect(outsideTableInsert(doc, tables, 25, 'X')).toBeNull();
  });
});

describe('settleOutsideTable', () => {
  it('moves a cursor at or in a table to the line below or above it, by direction', async () => {
    const { Text } = await import('@codemirror/state');
    const { settleOutsideTable } = await import('./tableField');
    const doc = Text.of(['top', '| a |', '| - |', '| 1 |', '', 'next']);
    const t = { from: 4, to: 21 };
    expect(settleOutsideTable(doc, t, 21, 22, false)).toBe(3); // Left from below: end of the line above
    expect(settleOutsideTable(doc, t, 21, 3, false)).toBe(22); // coming from above: the empty line below
    expect(settleOutsideTable(doc, t, 4, 3, false)).toBe(22); // Right from above steps over
    expect(settleOutsideTable(doc, t, 21, 99, true)).toBe(22); // a click at the end
    expect(settleOutsideTable(doc, t, 30, 3, false)).toBeNull();
  });
});
