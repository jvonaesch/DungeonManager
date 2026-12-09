import type { DiceRoll } from './dice';
import { readableNotation } from './notation';
import { captionParts } from './rollerStore';

/** The popup's heading: what was rolled, who rolled it, and the roll in words. See docs/ui/Dice Roller.md#Heading */
export interface RollHeading {
  /** What was pressed, e.g. "Dexterity check", or the name of a common roll; the roll in words otherwise. */
  title: string;
  /** The character or creature, when the roll came from a stat sheet or initiative. */
  character?: string;
  /** The roll in words ("Advantage + 5"); left out when it is already the title. */
  detail?: string;
}

/**
 * Builds the heading from the roller state. A label "Aria · Dexterity check" splits into the character and the
 * title. A common roll's name (`title`) replaces both; a common roll that keeps the previous name (`extra`) only adds
 * its name to the detail when the roll in words does not already say it (e.g. "Bless · 1d20 + 1d4 + 5").
 */
export function rollHeading(state: { dice: DiceRoll; label?: string; title?: string; extra?: string }): RollHeading {
  const words = readableNotation(state.dice);
  const parts = captionParts([state.label]);
  const title = state.title ?? parts.at(-1) ?? words;
  const character = !state.title && parts.length > 1 ? parts.slice(0, -1).join(' · ') : undefined;
  const extra = state.extra && !words.toLowerCase().includes(state.extra.toLowerCase()) ? state.extra : undefined;
  const detail = captionParts([extra, words]).join(' · ');
  return {
    title,
    ...(character ? { character } : {}),
    ...(detail.toLowerCase() !== title.toLowerCase() ? { detail } : {}),
  };
}
