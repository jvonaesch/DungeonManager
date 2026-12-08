/** Dice notation helpers. See docs/ui/Dice Roller.md */
import type { DiceRoll, DieSides } from './dice';

export const DIE_SIDES: readonly DieSides[] = [4, 6, 8, 10, 12, 20, 100];

/** Formats a roll as notation, e.g. `2d6 + 3` or `1d20 − 1`. */
export function formatNotation({ count, sides, modifier }: DiceRoll): string {
  const dice = `${count}d${sides}`;
  if (modifier === 0) return dice;
  return `${dice} ${modifier > 0 ? '+' : '−'} ${Math.abs(modifier)}`;
}

/** Formats a modifier with an explicit sign, e.g. `+3`, `−1`, `+0`. */
export function formatModifier(modifier: number): string {
  return modifier < 0 ? `−${Math.abs(modifier)}` : `+${modifier}`;
}
