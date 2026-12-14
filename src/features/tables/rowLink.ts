import { classifyHref, resolvePathTarget, resolveWikiTarget, wikiInsertFor } from '../text/links';
import { inlineText, parseInline } from '../text/markdown';
import { isLinkable } from '../text/anchors';
import { isLibraryRef } from '../library/libraryRef';

/**
 * Entries of a random table are markdown. An entry is a **link** when its whole text is one markdown link to a file of
 * the campaign (`[[Goblin]]`, `[[Spells#Fireball|Fireball]]`, `[label](path/File.json#Heading)`, `[[#Other table]]`
 * for a table of the same file); the file or card or table it names is what a click opens and what the entry stands
 * for. This file reads and writes such texts. See docs/ui/Random Tables View.md#Table entries
 */
export interface RowLink {
  /** Written as `[[wiki]]` link (found by name) or as `[label](path)`. */
  wiki: boolean;
  /** `[[target]]` name or the path of the link; empty for a link into the same file (`[[#Table]]`). */
  target: string;
  /** Text after `#`: the name of a card or table (or a heading of a text); empty without one. */
  heading: string;
  /** The text the link shows. */
  label: string;
  /** For `[label](href)` links, the href as written (so it can be kept when the label changes). */
  href: string;
}

/** The link an entry's text consists of, or null when it is plain text or anything more than one link to a file. */
export function rowLinkOf(text: string): RowLink | null {
  const nodes = parseInline(text.trim());
  if (nodes.length !== 1) return null;
  const node = nodes[0];
  if (node.type === 'wikilink') {
    // `[[library:spell/Name]]` is a link into a library: it shows a card, not a file, so the entry stays plain markdown.
    if ((!node.target && !node.heading) || isLibraryRef(node.target)) return null;
    return {
      wiki: true,
      target: node.target,
      heading: node.heading,
      label: node.alias || node.heading || node.target,
      href: '',
    };
  }
  if (node.type === 'link') {
    const kind = classifyHref(node.href);
    if (kind.kind === 'anchor' && kind.heading)
      return { wiki: false, target: '', heading: kind.heading, label: inlineText(node.children), href: node.href };
    if (kind.kind === 'file')
      return {
        wiki: false,
        target: kind.path,
        heading: kind.heading,
        label: inlineText(node.children),
        href: node.href,
      };
  }
  return null;
}

/** Whether the entry's whole text is a link to a file (or to a table of the same file). */
export const isLinked = (text: string) => rowLinkOf(text) !== null;

/** The file a link names (the tables file itself for `[[#Table]]`), or null when the file is not in the campaign. */
export function resolveRowLink(link: RowLink, files: string[], from: string): string | null {
  if (!link.target) return from;
  return link.wiki ? resolveWikiTarget(link.target, files, from) : resolvePathTarget(link.target, files, from);
}

/** `text` without markdown, the label of a link made around an existing entry. */
export function plainLabel(text: string): string {
  return inlineText(parseInline(text))
    .replace(/[[\]|\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The text of an entry for a place without markdown (links show their label). */
export function entryLabel(text: string): string {
  const link = rowLinkOf(text);
  return link ? plainLabel(link.label) : plainLabel(text);
}

/** `[[target#heading|label]]`, without the alias when the link would show the same text anyway. */
export function wikiText(target: string, heading: string, label: string): string {
  const inner = heading ? `${target}#${heading}` : target;
  const alias = plainLabel(label);
  return alias && (heading || alias !== target) ? `[[${inner}|${alias}]]` : `[[${inner}]]`;
}

/** The same link with another label. */
export function withLabel(link: RowLink, label: string): string {
  if (link.wiki) return wikiText(link.target, link.heading, label || link.label);
  return `[${plainLabel(label || link.label)}](${link.href})`;
}

/**
 * The text of an entry that links to `path` (and to the card or table `heading` in it), written as the shortest
 * `[[name]]` that finds the file (a `[label](<path>)` link when its name can't be written in one).
 */
export function fileLinkText(path: string, heading: string, label: string, files: string[], from: string): string {
  const name = heading && isLinkable(heading) ? heading : '';
  const insert = wikiInsertFor(path, files, from);
  if (isLinkable(insert)) return wikiText(insert, name, label || name);
  return `[${plainLabel(label || name) || path}](<${path}${name ? `#${name}` : ''}>)`;
}

/** The text of an entry that links to the table `name` of its own file, or `label` alone when that can't be written. */
export function sameFileTableText(name: string, label: string): string {
  return isLinkable(name) ? wikiText('', name.trim(), label || name) : plainLabel(label || name);
}

/**
 * An entry's text for another file than the one it was written in: a link into its own file (`[[#Table]]`) becomes a
 * link into `from` (the name that finds that file), or plain text when that is not known.
 */
export function qualifyLink(text: string, from: string | null): string {
  const link = rowLinkOf(text);
  if (!link || link.target) return text;
  if (!from) return plainLabel(link.label);
  return wikiText(from, link.heading, link.label);
}

/** What the link of a dragged-in entry becomes on an entry that has a text of its own: the text becomes its label. */
export function relabel(link: string, label: string): string {
  const parsed = rowLinkOf(link);
  return parsed ? withLabel(parsed, plainLabel(label) || parsed.label) : link;
}
