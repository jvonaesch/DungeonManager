import { describe, expect, it } from 'vitest';
import type { RollTable } from '../../types/tables';
import type { Tables } from '../../types/tables';
import {
  followReferences,
  diceLabel,
  diceMismatch,
  firstRowNumber,
  rollRange,
  rowForRoll,
  tableDice,
} from './tableDice';
import { parseNotation } from '../dice/notation';

const table = (rows: number, extra: Partial<RollTable> = {}): RollTable => ({
  id: 't',
  name: 'T',
  rows: Array.from({ length: rows }, (_, i) => ({ id: `r${i}`, text: `${i}` })),
  ...extra,
});
const range = (text: string) => {
  const parsed = parseNotation(text);
  if (!parsed.ok) throw new Error(parsed.error);
  return rollRange(parsed.dice);
};

describe('tableDice', () => {
  it('rolls 1d<rows> by default and needs two rows for it', () => {
    expect(tableDice(table(3))?.groups).toEqual([{ count: 1, sides: 3 }]);
    expect(tableDice(table(1))).toBeNull();
    expect(diceLabel(table(0))).toBe('1d1');
    expect(firstRowNumber(table(3))).toBe(1);
  });

  it('uses the die of the table, falling back to the default when it cannot be read', () => {
    expect(tableDice(table(1, { dice: '2d6' }))?.groups).toEqual([{ count: 2, sides: 6 }]);
    expect(tableDice(table(0, { dice: '2d6' }))).toBeNull();
    expect(diceLabel(table(4, { dice: '1d8 + 2' }))).toBe('1d8+2');
    expect(diceLabel(table(4, { dice: 'nonsense' }))).toBe('1d4');
  });

  it('knows the lowest and highest roll', () => {
    expect(range('2d6')).toEqual({ min: 2, max: 12 });
    expect(range('1d8+2')).toEqual({ min: 3, max: 10 });
    expect(range('4d6kh3')).toEqual({ min: 3, max: 18 });
    expect(range('d100')).toEqual({ min: 1, max: 100 });
  });

  it('numbers the first row with the lowest roll and rerolls totals without a row', () => {
    const t = table(11, { dice: '2d6' });
    expect(firstRowNumber(t)).toBe(2);
    expect(rowForRoll(t, 2)).toBe(0);
    expect(rowForRoll(t, 12)).toBe(10);
    const short = table(5, { dice: '2d6' });
    expect(rowForRoll(short, 6)).toBe(4);
    expect(rowForRoll(short, 7)).toBeNull();
    expect(rowForRoll({ ...short, outOfRange: 'nearest' }, 9)).toBe(4);
    expect(rowForRoll(short, 9, true)).toBe(4);
    expect(rowForRoll(table(3), 0, true)).toBe(0);
    expect(rowForRoll(table(0), 1)).toBeNull();
  });

  it('warns when the die and the rows do not match', () => {
    expect(diceMismatch(table(3))).toBeNull();
    expect(diceMismatch(table(11, { dice: '2d6' }))).toBeNull();
    expect(diceMismatch(table(5, { dice: '2d6' }))).toBe(
      '2d6 rolls 2–12, but the rows only go to 6: rolls of 7–12 are rolled again.',
    );
    expect(diceMismatch(table(5, { dice: '2d6', outOfRange: 'nearest' }))).toMatch(/land on the last row/);
    expect(diceMismatch(table(5, { dice: '1d4' }))).toBe('1d4 rolls 1–4: row 5 can never be rolled.');
  });
});

describe('followReferences', () => {
  const file = (a: Partial<RollTable>, b: Partial<RollTable>): Tables => ({
    type: 'tables',
    version: 1,
    name: 'F',
    tables: [
      {
        id: 'a',
        name: 'A',
        rows: [
          { id: 'a0', text: 'x' },
          { id: 'a1', text: 'ref', table: 'b' },
        ],
        ...a,
      },
      {
        id: 'b',
        name: 'B',
        rows: [
          { id: 'b0', text: 'y' },
          { id: 'b1', text: 'z' },
        ],
        ...b,
      },
    ],
  });

  it('rolls on the table the rolled entry refers to', () => {
    const f = file({}, {});
    expect(followReferences(f, f.tables[0], 1, () => 0.99)).toEqual([{ tableId: 'b', total: 2, index: 1 }]);
    expect(followReferences(f, f.tables[0], 0, () => 0.99)).toEqual([]);
  });

  it('stops at tables that were rolled already', () => {
    const f = file(
      {},
      {
        rows: [
          { id: 'b0', text: 'back', table: 'a' },
          { id: 'b1', text: 'z', table: 'a' },
        ],
      },
    );
    expect(followReferences(f, f.tables[0], 1, () => 0)).toEqual([{ tableId: 'b', total: 1, index: 0 }]);
  });
});
