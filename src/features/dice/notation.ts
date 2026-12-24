/** Dice notation: parsing and formatting. See docs/ui/Dice Roller.md#Notation */
import { DIE_SIDES, effectiveKeep, isValidSides, MAX_SIDES, MIN_SIDES, type DiceGroup, type DiceRoll } from './dice';

export { DIE_SIDES, MAX_SIDES, MIN_SIDES };

export const MAX_DICE = 20;
export const MAX_GROUPS = 6;
export const MAX_MODIFIER = 99;

/** Formats one group, e.g. `2d6` or `4d6kh3`. */
export function formatGroup(group: DiceGroup): string {
  const keep = effectiveKeep(group);
  const base = `${group.count}d${group.sides}`;
  return keep ? `${base}${keep.mode === 'highest' ? 'kh' : keep.mode === 'extreme' ? 'ke' : 'kl'}${keep.count}` : base;
}

/** Formats a roll as notation, e.g. `2d6 + 3`, `1d8 + 2d6 − 1` or `2d20kh1 + 5`. */
export function formatNotation({ groups, modifier }: DiceRoll): string {
  const dice = groups.map(formatGroup).join(' + ');
  if (modifier === 0) return dice;
  return `${dice} ${modifier > 0 ? '+' : '−'} ${Math.abs(modifier)}`;
}

/** Formats a modifier with an explicit sign, e.g. `+3`, `−1`, `+0`. */
export function formatModifier(modifier: number): string {
  return modifier < 0 ? `−${Math.abs(modifier)}` : `+${modifier}`;
}

/** Plain-language description of a keep rule, e.g. "Advantage" or "Keep highest 3". */
export function describeKeep(group: DiceGroup): string | null {
  const keep = effectiveKeep(group);
  if (!keep) return null;
  if (keep.mode === 'extreme')
    return group.count === 2 && keep.count === 1 ? 'Emphasis roll' : `Keep most extreme ${keep.count}`;
  if (group.sides === 20 && group.count === 2 && keep.count === 1)
    return keep.mode === 'highest' ? 'Advantage' : 'Disadvantage';
  return `Keep ${keep.mode} ${keep.count}`;
}

/**
 * A roll in words, for the popup's subtitle: `2d20kh1 + 5` → "Advantage + 5", `4d6kh3` → "4d6 keep highest 3",
 * `1d8 + 2d6 − 1` stays as it is.
 */
export function readableNotation({ groups, modifier }: DiceRoll): string {
  const dice = groups
    .map((g) => {
      const keep = describeKeep(g);
      if (!keep) return formatGroup(g);
      if (keep === 'Advantage' || keep === 'Disadvantage' || keep === 'Emphasis roll') return keep;
      return `${g.count}d${g.sides} ${keep.toLowerCase()}`;
    })
    .join(' + ');
  if (modifier === 0) return dice;
  return `${dice} ${modifier > 0 ? '+' : '−'} ${Math.abs(modifier)}`;
}

export type ParseResult = { ok: true; dice: DiceRoll } | { ok: false; error: string };

export interface ParseOptions {
  /**
   * The modifier of the previous roll, which `x` stands for (e.g. `2d20kh1 + x` rerolls with advantage and keeps
   * the bonus). Without it, `x` is accepted as 0, so saved notation such as common rolls can be checked.
   */
  previousModifier?: number;
}

/** A die, or `adv` / `dis`, as typed; two of them side by side (only spaces between) read as joined by a plus. */
const DIE_WORD = String.raw`(?<![a-z\d%])(?:\d*d(?:\d+|%)(?:(?:kh|kl|ke|k|dh|dl|adv|dis)\d*)?|adv|dis)(?![a-z\d%])`;
const TWO_DICE = new RegExp(`(${DIE_WORD})\\s+(?=${DIE_WORD})`, 'g');

const TERM = /^(\d*)d(\d+|%)(?:(kh|kl|ke|k|dh|dl|adv|dis)(\d*))?$/;

/**
 * Parses dice notation. Accepts groups and numbers joined by `+` and `-`:
 * `2d6+3`, `d20 - 1`, `1d8 + 2d6`, `4d6kh3` (keep highest 3), `2d20kl1` (keep lowest), `2d20ke1` (keep most extreme, an emphasis roll),
 * `4d6dl1` (drop lowest), two dice separated by a space only (`2d6 1d8`) are joined by a plus, `d%` (= d100), `adv` / `dis` (= `2d20kh1` / `2d20kl1`, also as `d20adv`) and `x`
 * (= the sum of the flat modifiers of the previous roll, see `ParseOptions`).
 */
export function parseNotation(text: string, { previousModifier = 0 }: ParseOptions = {}): ParseResult {
  const input = text
    .toLowerCase()
    .replace(/[−–]/g, '-')
    .replace(/\badvantage\b/g, 'adv')
    .replace(/\bdisadvantage\b/g, 'dis')
    .replace(/(d\d+|d%)\s+(adv|dis)\b/g, '$1$2')
    .replace(TWO_DICE, '$1+')
    .replace(/\s+/g, '');
  if (!input) return { ok: false, error: 'Type a roll, e.g. 2d6+3.' };

  const groups: DiceGroup[] = [];
  let modifier = 0;
  let usedX = false;
  const parts = input.match(/[+-]?[^+-]+/g) ?? [];
  if (parts.join('') !== input) return { ok: false, error: `Could not read "${text.trim()}".` };

  for (const part of parts) {
    const negative = part.startsWith('-');
    const term = part.replace(/^[+-]/, '');
    if (/^\d+$/.test(term)) {
      modifier += (negative ? -1 : 1) * Number(term);
      continue;
    }
    if (term === 'x') {
      if (usedX) return { ok: false, error: 'Use x at most once.' };
      usedX = true;
      modifier += (negative ? -1 : 1) * previousModifier;
      continue;
    }
    if (term === 'adv' || term === 'dis') {
      if (negative) return { ok: false, error: 'Dice cannot be subtracted.' };
      groups.push({ count: 2, sides: 20, keep: { mode: term === 'adv' ? 'highest' : 'lowest', count: 1 } });
      continue;
    }
    const match = TERM.exec(term);
    if (!match) return { ok: false, error: `"${term}" is not a roll. Use e.g. 2d6, 4d6kh3, 2d20ke1, +3 or +x.` };
    if (negative) return { ok: false, error: 'Dice cannot be subtracted.' };
    const [, countText, sidesText, keepCode, keepText] = match;
    let count = countText ? Number(countText) : 1;
    const sides = sidesText === '%' ? 100 : Number(sidesText);
    if (!isValidSides(sides))
      return { ok: false, error: `Dice need between ${MIN_SIDES} and ${MAX_SIDES} sides (d${sides} given).` };
    const group: DiceGroup = { count, sides };
    if (keepCode === 'adv' || keepCode === 'dis') {
      if (count === 1) count = group.count = 2;
      group.keep = { mode: keepCode === 'adv' ? 'highest' : 'lowest', count: 1 };
    } else if (keepCode) {
      const n = keepText ? Number(keepText) : 1;
      if (keepCode.startsWith('d')) {
        // Drop n highest / lowest = keep the rest from the other end.
        group.keep = { mode: keepCode === 'dl' ? 'highest' : 'lowest', count: count - n };
      } else {
        group.keep = { mode: keepCode === 'kl' ? 'lowest' : keepCode === 'ke' ? 'extreme' : 'highest', count: n };
      }
      if (group.keep.count < 1) return { ok: false, error: `${term} would not keep any dice.` };
    }
    if (count < 1) return { ok: false, error: 'Roll at least one die.' };
    if (count > MAX_DICE) return { ok: false, error: `At most ${MAX_DICE} dice per group.` };
    if (group.keep && group.keep.count >= count) delete group.keep;
    groups.push(group);
  }

  if (groups.length === 0) return { ok: false, error: 'Add at least one die, e.g. 1d20.' };
  if (groups.length > MAX_GROUPS) return { ok: false, error: `At most ${MAX_GROUPS} dice groups.` };
  if (Math.abs(modifier) > MAX_MODIFIER)
    return { ok: false, error: `The modifier must be between −${MAX_MODIFIER} and +${MAX_MODIFIER}.` };
  return { ok: true, dice: { groups, modifier } };
}
