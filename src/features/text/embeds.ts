import type { RollTable } from '../../types/tables';
import { roll } from '../dice/dice';
import { MAX_REROLLS, rowForRoll, tableDice } from '../tables/tableDice';
import { isPicture } from './editorWidgets';
import { isLibraryTarget, resolveLibraryTarget, type LibraryHit } from '../library/libraryRef';
import { resolveWikiTarget } from './links';
import { sameHeading } from './markdown';

/**
 * `![[Doc]]`, `![[Doc#Heading]]` and `![[Tables#Table name]]`: shows another file of the campaign inside the text, in
 * a small scrollable tile that renders it in view mode (see `EmbedPreview.tsx`). This file holds the parts that need
 * no React: finding the target, cutting out a section, rolling a table. See docs/ui/Text View.md#Embeds
 */

/** What an embed points at. */
export interface EmbedTarget {
  file: string;
  /** Heading of a text or name of a table; empty for the whole file. */
  heading: string;
  /** Set for `![[library:table/Name]]`: the library entry shown instead of a file (`file` then holds the `library:` text). */
  library?: LibraryHit;
}

/** The file (and heading or table) of `![[raw]]`, or null when it is no file of the campaign or a picture. */
export function embedOf(raw: string, files: string[], from: string): EmbedTarget | null {
  const libraryName = raw.split('|')[0].trim();
  // `![[library:table/Name]]`: an entry of the libraries (campaign before global), not a file.
  if (isLibraryTarget(libraryName)) {
    const library = resolveLibraryTarget(libraryName);
    return library ? { file: libraryName, heading: '', library } : null;
  }
  const [name, ...rest] = raw.split('|')[0].split('#');
  const file = name.trim() ? resolveWikiTarget(name, files, from) : from;
  if (!file || isPicture(file)) return null;
  return { file, heading: rest.join('#').trim() };
}

/** Plain text of a markdown line: symbols of links, emphasis, headings and quotes dropped. */
function plainLine(line: string): string {
  return line
    .replace(/^\s*(?:>\s*)+/, '')
    .replace(/^\s{0,3}#{1,6}\s+/, '')
    .replace(
      /!?\[\[([^\]|#]*)(?:#([^\]|]*))?(?:\|([^\]]*))?\]\]/g,
      (_a, n: string, h: string, alias: string) => alias || n || h || '',
    )
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`=~]/g, '')
    .trim();
}

/** The markdown to render of a text: without front matter, and with a heading only the section under it (up to the next heading of the same or a higher level), or null when the heading is not there. */
export function sectionOf(text: string, heading: string): string | null {
  let lines = text.split(/\r?\n/);
  if (lines[0]?.trim() === '---') {
    const end = lines.findIndex((l, i) => i > 0 && /^(---|\.\.\.)\s*$/.test(l));
    if (end > 0) lines = lines.slice(end + 1);
  }
  if (heading) {
    const level = (l: string) => /^ {0,3}(#{1,6})\s/.exec(l)?.[1].length ?? 0;
    const start = lines.findIndex((l) => level(l) > 0 && sameHeading(plainLine(l), heading));
    if (start < 0) return null;
    const depth = level(lines[start]);
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i++)
      if (level(lines[i]) > 0 && level(lines[i]) <= depth) {
        end = i;
        break;
      }
    lines = lines.slice(start, end);
  }
  return lines.join('\n');
}

/** The index of the row a roll on `table` lands on (rerolling totals without a row), with the total, or null if it can't be rolled. */
export function rollOnTable(table: RollTable, random?: () => number): { total: number; index: number } | null {
  const dice = tableDice(table);
  if (!dice) return null;
  for (let i = 0; ; i++) {
    const { total } = roll(dice, random);
    const index = rowForRoll(table, total, i >= MAX_REROLLS ? true : undefined);
    if (index !== null) return { total, index };
  }
}
