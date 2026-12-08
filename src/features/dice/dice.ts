/** Dice rolling core. See docs/ui/Dice Roller.md */
export type DieSides = 4 | 6 | 8 | 10 | 12 | 20 | 100;

export interface DiceRoll {
  count: number;
  sides: DieSides;
  modifier: number;
}

export interface DiceResult extends DiceRoll {
  rolls: number[];
  total: number;
}

export function roll({ count, sides, modifier }: DiceRoll, random: () => number = Math.random): DiceResult {
  const rolls = Array.from({ length: count }, () => Math.floor(random() * sides) + 1);
  const total = rolls.reduce((sum, value) => sum + value, 0) + modifier;
  return { count, sides, modifier, rolls, total };
}
