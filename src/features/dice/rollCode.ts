/** Dice rolls written in markdown. See docs/ui/Text View.md#Dice rolls */
import type { DiceRoll } from './dice';
import { parseNotation } from './notation';

/** A `` `dice: …` `` inline code that can be read as a roll. */
export interface RollCode {
  dice: DiceRoll;
  /** The dice as the author wrote them, e.g. `1d20+5`. */
  notation: string;
  /** Text after `|`, shown on the button and as the popup's title, e.g. `Longbow attack`. */
  label?: string;
}

/**
 * Reads the text of an inline code as a roll: `dice: 2d6+3`, `dice: d20 + 5 | Stealth` or `dice: adv`
 * (`roll:` works too). Returns null when it is not a roll or the notation can't be read, so the code stays code.
 */
export function parseRollCode(code: string): RollCode | null {
  const match = /^\s*(?:dice|roll)\s*:\s*([^|]+?)\s*(?:\|\s*(.*?)\s*)?$/i.exec(code);
  if (!match) return null;
  const parsed = parseNotation(match[1]);
  if (!parsed.ok) return null;
  return { dice: parsed.dice, notation: match[1], ...(match[2] ? { label: match[2] } : {}) };
}
