import { useCommonRolls } from '../dice/commonRolls';
import { parseNotation, readableNotation } from '../dice/notation';
import { useRoller } from '../dice/rollerStore';
import { fuzzyFilter } from './fuzzy';
import type { PaletteItem } from './modes';

/** Dice in the palette: typed notation and the saved common rolls. See docs/ui/Command Palette.md#Dice */

/** Whether text reads as a roll worth offering without the `/` prefix (it has a die, e.g. `2d6+3`). */
export const looksLikeRoll = (text: string) => /^\s*\d*d(\d+|%)/i.test(text) && parseNotation(text).ok;

/** The roll the text stands for, if it can be read. */
export function notationItem(text: string): PaletteItem | null {
  const parsed = parseNotation(text);
  if (!parsed.ok) return null;
  const label = readableNotation(parsed.dice);
  return {
    id: `dice:${text}`,
    title: `Roll ${label}`,
    icon: 'd20',
    run: () => void useRoller.getState().openRoller(parsed.dice),
  };
}

/** The typed roll (when it can be read), then the common rolls whose name or notation matches. */
export function diceItems(text: string): PaletteItem[] {
  const typed = text ? notationItem(text) : null;
  const rolls = fuzzyFilter(text, [...useCommonRolls.getState().rolls], (r) => `${r.label} ${r.notation}`);
  const common = rolls.map((r): PaletteItem => ({
    id: `common:${r.label}:${r.notation}`,
    title: r.label,
    detail: r.notation,
    shortcut: 'Common roll',
    icon: 'd20',
    run: () => void useRoller.getState().rollCommon(r.notation, r.label, r.keepName),
  }));
  return typed ? [typed, ...common] : common;
}
