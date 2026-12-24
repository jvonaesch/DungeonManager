/** Dice rolling core. See docs/ui/Dice Roller.md#Dice model */
/** Number of sides of a die. Any whole number from `MIN_SIDES` to `MAX_SIDES` works (e.g. d3, d7, d30). */
export type DieSides = number;

/** The standard dice, offered as buttons in the popup and drawn with their own shape. */
export const DIE_SIDES: readonly DieSides[] = [4, 6, 8, 10, 12, 20, 100];

export const MIN_SIDES = 1;
export const MAX_SIDES = 1000;

/** Standard dice have their own pictogram; all other sizes are drawn as a circle. */
export function isStandardDie(sides: DieSides): boolean {
  return DIE_SIDES.includes(sides);
}

export function isValidSides(sides: number): boolean {
  return Number.isInteger(sides) && sides >= MIN_SIDES && sides <= MAX_SIDES;
}

/**
 * Sum only some dice of a group: the `count` highest, the lowest, or the most extreme ones, those furthest from the
 * die's average (e.g. advantage = 2d20, keep highest 1; an emphasis roll = 2d20, keep extreme 1).
 */
export interface Keep {
  mode: 'highest' | 'lowest' | 'extreme';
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

/**
 * Which dice count towards the total. Ties drop the later die (for `extreme`, the lower one first). `extreme` needs the die's `sides`: it keeps the dice
 * furthest from the average, (sides + 1) / 2 (on a d20, 1 and 20 are as extreme as it gets, then 2 and 19, ...).
 */
export function keptDice(rolls: number[], keep: Keep | undefined, sides = 0): boolean[] {
  if (!keep || keep.count >= rolls.length) return rolls.map(() => true);
  const average = (sides + 1) / 2;
  const rank = (value: number) =>
    keep.mode === 'extreme' ? -Math.abs(value - average) : keep.mode === 'highest' ? -value : value;
  const order = rolls
    .map((value, index) => ({ value, index }))
    .sort(
      (a, b) =>
        rank(a.value) - rank(b.value) ||
        // Equally extreme (1 and 20 on a d20): the better, higher roll counts.
        (keep.mode === 'extreme' ? b.value - a.value : 0) ||
        a.index - b.index,
    );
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
  return { rolls, kept: keptDice(rolls, effectiveKeep(group), group.sides) };
}

export function roll(diceRoll: DiceRoll, random: () => number = Math.random): DiceResult {
  const groups = diceRoll.groups.map((g) => rollGroup(g, random));
  return { dice: diceRoll, groups, total: sumKept(groups, diceRoll.modifier) };
}

/** Whether a die is a natural 20 that counts towards the total. */
export function isNatural20(sides: DieSides, value: number, kept: boolean): boolean {
  return sides === 20 && value === 20 && kept;
}

/** Whether a die is a natural 1 that counts towards the total (the quiet counterpart of a natural 20). */
export function isNatural1(sides: DieSides, value: number, kept: boolean): boolean {
  return sides === 20 && value === 1 && kept;
}

/**
 * Natural 20s and 1s only mean something for a roll of d20s alone: one group of d20s (`1d20`, `6d20`, `2d20kh1`, advantage,
 * disadvantage). Mixed with other dice, or other groups, nothing is called out.
 */
export function isSingleD20Roll(roll: DiceRoll): boolean {
  return roll.groups.length === 1 && roll.groups[0].sides === 20;
}

/** Whether any kept d20 of a result shows a 1 (only for a roll of d20s alone, see `isSingleD20Roll`). */
export function hasNatural1(result: DiceResult): boolean {
  if (!isSingleD20Roll(result.dice)) return false;
  return result.groups.some((g, gi) =>
    g.rolls.some((value, i) => isNatural1(result.dice.groups[gi]?.sides ?? 0, value, g.kept[i])),
  );
}

/** Whether any kept d20 of a result shows a 20 (only for a roll of d20s alone, see `isSingleD20Roll`). */
export function hasNatural20(result: DiceResult): boolean {
  if (!isSingleD20Roll(result.dice)) return false;
  return result.groups.some((g, gi) =>
    g.rolls.some((value, i) => isNatural20(result.dice.groups[gi]?.sides ?? 0, value, g.kept[i])),
  );
}
