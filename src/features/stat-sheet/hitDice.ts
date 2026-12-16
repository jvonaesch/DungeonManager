import { dice as diceRoll, roll } from '../dice/dice';
import { parseNotation } from '../dice/notation';
import type { StatSheet } from '../../types/statSheet';
import { modifierOf, withHitPoints } from './abilities';

/**
 * Hit dice of a character: the pool comes from `hitDice` ("5d8", "3d10 + 2d8"), the spent ones are `hitDiceUsed` by die
 * size. A short rest can spend them to heal, a long rest gives back half of the pool. See docs/ui/Stat Sheet View.md#Hit dice
 */
export interface HitDieSize {
  sides: number;
  total: number;
  left: number;
}

/** The hit dice of a sheet by die size (largest first), with how many are left. Empty when `hitDice` is no dice notation. */
export function hitDicePool(sheet: Pick<StatSheet, 'hitDice' | 'hitDiceUsed'>): HitDieSize[] {
  const parsed = sheet.hitDice?.trim() ? parseNotation(sheet.hitDice) : null;
  if (!parsed?.ok) return [];
  const totals = new Map<number, number>();
  for (const g of parsed.dice.groups) totals.set(g.sides, (totals.get(g.sides) ?? 0) + g.count);
  return [...totals]
    .sort(([a], [b]) => b - a)
    .map(([sides, total]) => ({ sides, total, left: Math.max(0, total - (sheet.hitDiceUsed?.[String(sides)] ?? 0)) }));
}

export const hitDiceLeft = (pool: readonly HitDieSize[]) => pool.reduce((n, d) => n + d.left, 0);
export const hitDiceTotal = (pool: readonly HitDieSize[]) => pool.reduce((n, d) => n + d.total, 0);

export interface HitDiceSpent {
  sheet: StatSheet;
  /** The dice rolled, by die size, in order. */
  rolls: { sides: number; value: number }[];
  /** Hit points gained (after the maximum). */
  healed: number;
}

/**
 * Spends hit dice (`spend`: count by die size, capped by what is left): each die heals its roll plus the
 * Constitution modifier (at least 0). Current hit points stop at the maximum.
 */
export function spendHitDice(
  sheet: StatSheet,
  spend: Record<number, number>,
  random: () => number = Math.random,
): HitDiceSpent {
  const con = modifierOf(sheet, 'con');
  const used = { ...sheet.hitDiceUsed };
  const rolls: HitDiceSpent['rolls'] = [];
  let heal = 0;
  for (const d of hitDicePool(sheet)) {
    const count = Math.min(Math.max(0, Math.floor(spend[d.sides] ?? 0)), d.left);
    for (let i = 0; i < count; i++) {
      const value = roll(diceRoll(1, d.sides), random).total;
      rolls.push({ sides: d.sides, value });
      heal += Math.max(0, value + con);
    }
    if (count > 0) used[String(d.sides)] = (used[String(d.sides)] ?? 0) + count;
  }
  const hp = sheet.hitPoints;
  const current = Math.min(hp.max, Math.max(hp.current, 0) + heal);
  const healed = Math.max(0, current - Math.max(hp.current, 0));
  if (rolls.length === 0) return { sheet, rolls, healed: 0 };
  const healedSheet = { ...sheet, hitDiceUsed: used };
  return {
    sheet: { ...healedSheet, ...withHitPoints(healedSheet, { ...hp, current: Math.max(hp.current, current) }) },
    rolls,
    healed,
  };
}

/** Spends one hit die of `sides` that was rolled elsewhere (e.g. in the dice popup) as `value`. */
export function spendHitDie(sheet: StatSheet, sides: number, value: number): HitDiceSpent {
  return spendHitDice(sheet, { [sides]: 1 }, () => (Math.min(Math.max(value, 1), sides) - 0.5) / sides);
}

/** What a long rest gives back: half of the pool (at least one die), the largest dice first. */
export function regainHitDice(sheet: StatSheet): StatSheet {
  const used = sheet.hitDiceUsed;
  if (!used || !Object.values(used).some((n) => n > 0)) return sheet;
  let budget = Math.max(1, Math.floor(hitDiceTotal(hitDicePool(sheet)) / 2));
  const next: Record<string, number> = {};
  for (const [key, n] of Object.entries(used).sort(([a], [b]) => Number(b) - Number(a))) {
    const back = Math.min(n, budget);
    budget -= back;
    if (n - back > 0) next[key] = n - back;
  }
  const out = { ...sheet };
  if (Object.keys(next).length) out.hitDiceUsed = next;
  else delete out.hitDiceUsed;
  return out;
}

/** The `hitDice` text and `hitDiceUsed` for rows of "left / total d sides" (rows without dice are dropped). */
export function withHitDiceRows(rows: readonly HitDieSize[]): Pick<StatSheet, 'hitDice' | 'hitDiceUsed'> {
  const kept = rows.filter((r) => r.total > 0);
  const used: Record<string, number> = {};
  for (const r of kept) {
    const spent = Math.max(0, r.total - Math.min(r.left, r.total));
    if (spent > 0) used[String(r.sides)] = (used[String(r.sides)] ?? 0) + spent;
  }
  return {
    hitDice: kept.length ? kept.map((r) => `${r.total}d${r.sides}`).join(' + ') : undefined,
    hitDiceUsed: Object.keys(used).length ? used : undefined,
  };
}

/** Hit dice to spend by die size. */
export type HitDiceSpend = Record<number, number>;

export const countSpend = (spend: HitDiceSpend) => Object.values(spend).reduce((n, c) => n + c, 0);

/** Whether a short rest could spend hit dice of the sheet: dice left and hit points missing. */
export const canSpendHitDice = (sheet: StatSheet) =>
  sheet.kind === 'character' &&
  sheet.hitPoints.current < sheet.hitPoints.max &&
  hitDicePool(sheet).some((d) => d.left > 0);
