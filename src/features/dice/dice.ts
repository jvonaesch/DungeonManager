/** Dice rolling core. See docs/ui/Dice Roller.md#Dice model */
export type DieSides = 4 | 6 | 8 | 10 | 12 | 20 | 100;

export const DIE_SIDES: readonly DieSides[] = [4, 6, 8, 10, 12, 20, 100];

/** Sum only the `count` highest or lowest dice of a group (e.g. advantage = 2d20, keep highest 1). */
export interface Keep {
  mode: 'highest' | 'lowest';
  count: number;
}

/** Dice of one type, e.g. `2d6` or `4d6kh3`. */
export interface DiceGroup {
  count: number;
  sides: DieSides;
  keep?: Keep;
}

/** A whole roll: one or more dice groups plus a flat modifier, e.g. `1d8 + 2d6 + 3`. */
export interface DiceRoll {
  groups: DiceGroup[];
  modifier: number;
}

export interface GroupResult {
  rolls: number[];
  /** Whether each die counts towards the total (false for dice dropped by `keep`). */
  kept: boolean[];
}

export interface DiceResult {
  dice: DiceRoll;
  groups: GroupResult[];
  total: number;
}

export function dice(count: number, sides: DieSides, modifier = 0): DiceRoll {
  return { groups: [{ count, sides }], modifier };
}

/** A d20 roll with a bonus, optionally with advantage or disadvantage. */
export function d20(bonus: number, mode: 'normal' | 'advantage' | 'disadvantage' = 'normal'): DiceRoll {
  if (mode === 'normal') return dice(1, 20, bonus);
  return {
    groups: [{ count: 2, sides: 20, keep: { mode: mode === 'advantage' ? 'highest' : 'lowest', count: 1 } }],
    modifier: bonus,
  };
}

/** A keep rule only matters when it drops at least one die. */
export function effectiveKeep(group: DiceGroup): Keep | undefined {
  return group.keep && group.keep.count >= 1 && group.keep.count < group.count ? group.keep : undefined;
}

/** Which dice count towards the total. Ties drop the later die. */
export function keptDice(rolls: number[], keep: Keep | undefined): boolean[] {
  if (!keep || keep.count >= rolls.length) return rolls.map(() => true);
  const order = rolls
    .map((value, index) => ({ value, index }))
    .sort((a, b) => (keep.mode === 'highest' ? b.value - a.value : a.value - b.value) || a.index - b.index);
  const kept = rolls.map(() => false);
  for (const { index } of order.slice(0, Math.max(0, keep.count))) kept[index] = true;
  return kept;
}

export function sumKept(groups: GroupResult[], modifier: number): number {
  let total = modifier;
  for (const g of groups) g.rolls.forEach((value, i) => g.kept[i] && (total += value));
  return total;
}

export function rollGroup(group: DiceGroup, random: () => number = Math.random): GroupResult {
  const rolls = Array.from({ length: group.count }, () => Math.floor(random() * group.sides) + 1);
  return { rolls, kept: keptDice(rolls, effectiveKeep(group)) };
}

export function roll(diceRoll: DiceRoll, random: () => number = Math.random): DiceResult {
  const groups = diceRoll.groups.map((g) => rollGroup(g, random));
  return { dice: diceRoll, groups, total: sumKept(groups, diceRoll.modifier) };
}
