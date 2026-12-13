import { tablesSchema, type RollTable, type Tables } from '../../types/tables';
import { cardIndexSchema, type Card, type CardIndex } from '../../types/cardIndex';
import { spellListSchema, type ListedSpell, type SpellList } from '../../types/spellList';
import { classifyHref, resolvePathTarget, resolveWikiTarget } from './links';
import { headingsOf, parseMarkdown, sameHeading } from './markdown';

/**
 * What the part after `#` of a link points at: a heading in a text, or the name of a table in a Random Tables file
 * (`[[Loot#Treasure hoard]]`). This file finds those anchors and keeps links to them in step when one is renamed.
 * See docs/ui/Text View.md#Links
 */

/** Headings of a markdown text, in order, without duplicates. */
export function headingTexts(text: string): string[] {
  const seen = new Set<string>();
  return headingsOf(parseMarkdown(text))
    .map((h) => h.text.trim())
    .filter((h) => h && !seen.has(h) && !!seen.add(h));
}

/** The Random Tables file in `text`, or null when it is not one. */
export function parseTables(text: string): Tables | null {
  try {
    const parsed = tablesSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Names of the tables of a Random Tables file, in order, without duplicates or empty names. */
export function tableNames(text: string): string[] {
  const seen = new Set<string>();
  return (parseTables(text)?.tables ?? []).map((t) => t.name.trim()).filter((n) => n && !seen.has(n) && !!seen.add(n));
}

/** The Spell List file in `text`, or null when it is not one. */
export function parseSpellList(text: string): SpellList | null {
  try {
    const parsed = spellListSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Names of the spells of a Spell List file, without duplicates or empty names. */
export function spellListNames(text: string): string[] {
  const seen = new Set<string>();
  return (parseSpellList(text)?.spells ?? [])
    .map((s) => s.name.trim())
    .filter((n) => n && !seen.has(n) && !!seen.add(n));
}

/** The Card Index file in `text`, or null when it is not one. */
export function parseCardIndex(text: string): CardIndex | null {
  try {
    const parsed = cardIndexSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Names of the cards of a Card Index file (any kind), without duplicates or empty names. */
export function cardNames(text: string): string[] {
  const seen = new Set<string>();
  return (parseCardIndex(text)?.cards ?? [])
    .map((c) => c.name.trim())
    .filter((n) => n && !seen.has(n) && !!seen.add(n));
}

/** The card a link names (letter case and punctuation are ignored, like headings). */
export function findCard(file: CardIndex, name: string): Card | null {
  const wanted = name.trim();
  return (
    file.cards.find((c) => c.name.trim() === wanted) ?? file.cards.find((c) => sameHeading(c.name, wanted)) ?? null
  );
}

/** What a link to `path` can name after `#`: headings of a text, table names of a Random Tables file, list and spell names of Spell List. */
export function anchorsOf(path: string, text: string): string[] {
  if (/\.(md|markdown)$/i.test(path)) return headingTexts(text);
  if (/\.json$/i.test(path))
    return parseCardIndex(text) ? cardNames(text) : parseSpellList(text) ? spellListNames(text) : tableNames(text);
  return [];
}

/** The table a link names (letter case and punctuation are ignored, like headings). */
export function findTable(file: Tables, name: string): RollTable | null {
  const wanted = name.trim();
  return (
    file.tables.find((t) => t.name.trim() === wanted) ?? file.tables.find((t) => sameHeading(t.name, wanted)) ?? null
  );
}

/** The spell a link names (letter case and punctuation are ignored, like headings). */
export function findSpell(file: SpellList, name: string): ListedSpell | null {
  const wanted = name.trim();
  return (
    file.spells.find((s) => s.name.trim() === wanted) ?? file.spells.find((s) => sameHeading(s.name, wanted)) ?? null
  );
}

/**
 * Renamed anchors between two lists: what remains after dropping the common start and end is one rename when both
 * sides have the same number of entries left (a rewritten heading), anything else is not a rename.
 */
export function listRenames(before: string[], after: string[]): [string, string][] {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let end = 0;
  while (
    end < before.length - start &&
    end < after.length - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  )
    end++;
  const a = before.slice(start, before.length - end);
  const b = after.slice(start, after.length - end);
  if (a.length !== b.length) return [];
  return a.flatMap((old, i) => (old && b[i] && !after.includes(old) ? [[old, b[i]] as [string, string]] : []));
}

/**
 * Anchors that were renamed by an edit of the file at `path`: headings of a text (a heading whose text changed,
 * the others unchanged) or tables of a tables file (the same table id with another name).
 */
export function renamedAnchors(path: string, before: string, after: string): [string, string][] {
  if (/\.(md|markdown)$/i.test(path)) return listRenames(headingTexts(before), headingTexts(after));
  if (!/\.json$/i.test(path)) return [];
  const [oldCards, newCards] = [parseCardIndex(before), parseCardIndex(after)];
  if (oldCards && newCards)
    return newCards.cards.flatMap((card) => {
      const [from, to] = [oldCards.cards.find((c) => c.id === card.id)?.name.trim(), card.name.trim()];
      return from && to && from !== to && !newCards.cards.some((c) => c.name.trim() === from)
        ? [[from, to] as [string, string]]
        : [];
    });
  const [oldList, newList] = [parseSpellList(before), parseSpellList(after)];
  if (oldList && newList)
    return newList.spells.flatMap((spell) => {
      const [from, to] = [oldList.spells.find((s) => s.id === spell.id)?.name.trim(), spell.name.trim()];
      return from && to && from !== to && !newList.spells.some((s) => s.name.trim() === from)
        ? [[from, to] as [string, string]]
        : [];
    });
  const [a, b] = [parseTables(before), parseTables(after)];
  if (!a || !b) return [];
  const out: [string, string][] = [];
  for (const table of b.tables) {
    const old = a.tables.find((t) => t.id === table.id);
    const [from, to] = [old?.name.trim(), table.name.trim()];
    if (from && to && from !== to && !b.tables.some((t) => t.name.trim() === from)) out.push([from, to]);
  }
  return out;
}

/** Anchor text that can be written in a `[[link]]` (no brackets, bars or hashes). */
export const isLinkable = (name: string) => !!name.trim() && !/[[\]|#\n]/.test(name);

export interface AnchorRename {
  /** The text the links are in. */
  notePath: string;
  files: string[];
  /** The file whose heading or table was renamed. */
  target: string;
  from: string;
  to: string;
}

/**
 * `text` with the links to the renamed anchor of `target` rewritten (`[[Note#Old]]`, `[[#Old]]`, `![[Tables#Old]]`
 * and `[text](note.md#old)`; aliases and everything else are kept), or null when none changes.
 */
export function renameAnchorLinks(text: string, change: AnchorRename): string | null {
  const { notePath, files, target, from, to } = change;
  if (!isLinkable(to)) return null;
  let changed = false;
  const next = text
    .replace(
      /(!?\[\[)([^\]|#\n]*)#([^\]|\n]*)([^\]\n]*\]\])/g,
      (all, open: string, name: string, anchor: string, rest: string) => {
        const here = name.trim() === '' ? notePath === target : resolveWikiTarget(name, files, notePath) === target;
        if (!here || !sameHeading(anchor, from)) return all;
        changed = true;
        return `${open}${name}#${to}${rest}`;
      },
    )
    .replace(
      /(\]\()(<?)([^)\s>#]*)#([^)\s>]*)(>?)/g,
      (all, open: string, lt: string, href: string, frag: string, gt: string) => {
        let decoded = frag;
        try {
          decoded = decodeURIComponent(frag);
        } catch {
          // Keep the text as written.
        }
        if (!sameHeading(decoded, from)) return all;
        const kind = classifyHref(href ? href : '#x');
        const here =
          kind.kind === 'anchor'
            ? notePath === target
            : kind.kind === 'file' && resolvePathTarget(kind.path, files, notePath) === target;
        if (!here) return all;
        changed = true;
        return `${open}${lt}${href}#${lt ? to : encodeURIComponent(to)}${gt}`;
      },
    );
  return changed ? next : null;
}
