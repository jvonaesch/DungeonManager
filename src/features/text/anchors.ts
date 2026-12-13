import { tablesSchema, type RollTable, type Tables } from '../../types/tables';
import { spellListsSchema, type ListedSpell, type SpellList, type SpellLists } from '../../types/spellLists';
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

/** The Spell Lists file in `text`, or null when it is not one. */
export function parseSpellLists(text: string): SpellLists | null {
  try {
    const parsed = spellListsSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Names of the lists and then of the spells of a Spell Lists file, without duplicates or empty names. */
export function spellListNames(text: string): string[] {
  const seen = new Set<string>();
  const file = parseSpellLists(text);
  const names = [
    ...(file?.lists.map((l) => l.name) ?? []),
    ...(file?.lists.flatMap((l) => l.spells.map((s) => s.name)) ?? []),
  ];
  return names.map((n) => n.trim()).filter((n) => n && !seen.has(n) && !!seen.add(n));
}

/** What a link to `path` can name after `#`: headings of a text, table names of a Random Tables file, list and spell names of Spell Lists. */
export function anchorsOf(path: string, text: string): string[] {
  if (/\.(md|markdown)$/i.test(path)) return headingTexts(text);
  if (/\.json$/i.test(path)) return parseSpellLists(text) ? spellListNames(text) : tableNames(text);
  return [];
}

/** The table a link names (letter case and punctuation are ignored, like headings). */
export function findTable(file: Tables, name: string): RollTable | null {
  const wanted = name.trim();
  return (
    file.tables.find((t) => t.name.trim() === wanted) ?? file.tables.find((t) => sameHeading(t.name, wanted)) ?? null
  );
}

/** What a link into a Spell Lists file names: a whole list, or one spell of a list. */
export type SpellTarget = { list: SpellList; spell?: undefined } | { list: SpellList; spell: ListedSpell };

/** The list (checked first) or spell a link names (letter case and punctuation are ignored, like headings). */
export function findSpellTarget(file: SpellLists, name: string): SpellTarget | null {
  const wanted = name.trim();
  const list = file.lists.find((l) => l.name.trim() === wanted) ?? file.lists.find((l) => sameHeading(l.name, wanted));
  if (list) return { list };
  const spells = file.lists.flatMap((l) => l.spells.map((spell) => ({ list: l, spell })));
  return (
    spells.find((s) => s.spell.name.trim() === wanted) ?? spells.find((s) => sameHeading(s.spell.name, wanted)) ?? null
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
  const [oldLists, newLists] = [parseSpellLists(before), parseSpellLists(after)];
  if (oldLists && newLists) {
    const named = (f: SpellLists) => [
      ...f.lists.map((l) => ({ id: l.id, name: l.name.trim() })),
      ...f.lists.flatMap((l) => l.spells.map((s) => ({ id: `${l.id}/${s.id}`, name: s.name.trim() }))),
    ];
    const [was, now] = [named(oldLists), named(newLists)];
    return now.flatMap((entry) => {
      const from = was.find((e) => e.id === entry.id)?.name;
      return from && entry.name && from !== entry.name && !now.some((e) => e.name === from)
        ? [[from, entry.name] as [string, string]]
        : [];
    });
  }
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
