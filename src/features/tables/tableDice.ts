import type { RollTable, Tables } from '../../types/tables';
import { dice as simpleDice, effectiveKeep, roll as rollDice, type DiceRoll } from '../dice/dice';
import { formatNotation, parseNotation } from '../dice/notation';

/**
 * The die of a roll table: by default one die with a side per row (1d<n>), or any notation chosen in
 * edit mode (e.g. 2d6, 1d100, 1d8+2). The first row is the lowest possible roll; rolls without a row are rerolled
 * (or land on the nearest row). See docs/ui/Random Tables View.md#Rolling
 */

/** What happens to a roll that has no row: roll again (default) or take the first / last row. */
export type OutOfRange = 'reroll' | 'nearest';

/** How often a roll without a row is rolled again before it falls back to the nearest row. */
export const MAX_REROLLS = 20;

/** The table's own die, or null when it follows the row count. Unreadable notation counts as none. */
export function customDice(table: RollTable): DiceRoll | null {
  const text = table.dice?.trim();
  if (!text) return null;
  const parsed = parseNotation(text);
  return parsed.ok ? parsed.dice : null;
}

/** What the table rolls, or null when it can't be rolled (fewer than two rows and no die of its own). */
export function tableDice(table: RollTable): DiceRoll | null {
  const custom = customDice(table);
  if (custom) return table.rows.length > 0 ? custom : null;
  return table.rows.length >= 2 ? simpleDice(1, table.rows.length) : null;
}

/** Notation shown on the roll button, e.g. `1d6` or `2d6 + 1`. */
export function diceLabel(table: RollTable): string {
  const custom = customDice(table);
  return custom ? formatNotation(custom).replace(/ /g, '') : `1d${Math.max(table.rows.length, 1)}`;
}

/** Lowest and highest total of a roll (kept dice only). */
export function rollRange(roll: DiceRoll): { min: number; max: number } {
  let min = roll.modifier;
  let max = roll.modifier;
  for (const group of roll.groups) {
    const kept = effectiveKeep(group)?.count ?? group.count;
    min += kept;
    max += kept * group.sides;
  }
  return { min, max };
}

/** The number of the first row: the lowest possible roll (1 with the default die). */
export function firstRowNumber(table: RollTable): number {
  const custom = customDice(table);
  return custom ? rollRange(custom).min : 1;
}

/**
 * Index of the row a roll lands on: the first row is the lowest possible roll. A total without a row gives null
 * (roll again), or with `outOfRange: 'nearest'` (or `nearest`) the first or last row; null for an empty table.
 */
export function rowForRoll(table: RollTable, total: number, nearest = table.outOfRange === 'nearest'): number | null {
  if (table.rows.length === 0) return null;
  const index = Math.round(total) - firstRowNumber(table);
  if (index >= 0 && index < table.rows.length) return index;
  return nearest ? Math.max(0, Math.min(table.rows.length - 1, index)) : null;
}

/**
 * Why the die doesn't fit the table, for the warning in edit mode: some rolls have no row, or some rows can never be
 * rolled. Null when every roll has exactly one row.
 */
export function diceMismatch(table: RollTable): string | null {
  const custom = customDice(table);
  if (!custom || table.rows.length === 0) return null;
  const { min, max } = rollRange(custom);
  const last = min + table.rows.length - 1;
  const notation = formatNotation(custom);
  const span = (a: number, b: number) => (a === b ? `${a}` : `${a}–${b}`);
  if (last < max) {
    const what = table.outOfRange === 'nearest' ? 'land on the last row' : 'are rolled again';
    return `${notation} rolls ${span(min, max)}, but the rows only go to ${last}: rolls of ${span(last + 1, max)} ${what}.`;
  }
  if (last > max) {
    const rows = last === max + 1 ? `row ${last}` : `rows ${span(max + 1, last)}`;
    return `${notation} rolls ${span(min, max)}: ${rows} can never be rolled.`;
  }
  return null;
}

/** A roll made on a table because an entry of the table rolled before it refers to it. */
export interface FollowedRoll {
  tableId: string;
  total: number;
  index: number;
}

/** The most tables that one roll follows through references. */
export const MAX_FOLLOWED = 8;

/**
 * Rolls on the tables the rolled entry refers to, then on the ones its result refers to, and so on. A table is
 * rolled once per chain, so references that loop stop at the first repeat.
 */
export function followReferences(
  file: Tables,
  table: RollTable,
  index: number,
  random: () => number = Math.random,
): FollowedRoll[] {
  const out: FollowedRoll[] = [];
  const seen = new Set([table.id]);
  let row = table.rows[index];
  while (row?.table && out.length < MAX_FOLLOWED) {
    const next = file.tables.find((t) => t.id === row.table);
    const dice = next && !seen.has(next.id) ? tableDice(next) : null;
    if (!next || !dice) break;
    seen.add(next.id);
    let hit: number | null = null;
    let total = 0;
    for (let tries = 0; hit === null; tries++) {
      total = rollDice(dice, random).total;
      hit = rowForRoll(next, total, tries >= MAX_REROLLS ? true : undefined);
    }
    out.push({ tableId: next.id, total, index: hit });
    row = next.rows[hit];
  }
  return out;
}
