/**
 * A small markdown parser for the Text view. It produces a tree of plain data (no HTML), which `TextView` turns into
 * React elements, so nothing from a file can run as script or markup: raw HTML in the text is shown as text.
 * Supported: headings, paragraphs, bold, italic, strikethrough, `==highlight==`, inline code, code blocks, quotes,
 * bullet, numbered and task lists (nested), tables, rules, links, images and Obsidian's `[[wikilinks]]`
 * and `![[embeds]]`. See docs/ui/Text View.md
 */

import type { DiceRoll } from '../dice/dice';
import { parseRollCode } from '../dice/rollCode';
import { splitRow as splitCells } from './tableEdit';
import { parseUseCode, spendText, type UseCode } from '../uses/useCode';

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  /** `` `dice: 2d6+3 | Label` ``: a button that rolls the dice. */
  | { type: 'roll'; dice: DiceRoll; notation: string; label: string }
  /** `` `bonus action` ``, `` `resource: Rage; 2` ``, `` `spell: 3, wis` ``: bold text, a button inside a stat sheet. */
  | { type: 'use'; use: UseCode }
  | { type: 'bold' | 'italic' | 'strike' | 'mark'; children: Inline[] }
  | { type: 'link'; href: string; children: Inline[] }
  /** `[[Note]]`, `[[Note|alias]]`, `[[Note#Heading]]`; `target` is empty for `[[#Heading]]` (same note). */
  | { type: 'wikilink'; target: string; heading: string; alias: string }
  | { type: 'image'; src: string; alt: string }
  /** `![[Note]]` / `![[picture.png]]` */
  | { type: 'embed'; target: string }
  | { type: 'break' };

export type Block =
  | { type: 'heading'; level: number; children: Inline[]; id: string }
  | { type: 'paragraph'; children: Inline[] }
  | { type: 'code'; lang: string; text: string }
  | { type: 'quote'; children: Block[] }
  | { type: 'list'; ordered: boolean; start: number; items: ListItem[] }
  | { type: 'table'; head: Inline[][]; align: ('left' | 'center' | 'right' | null)[]; rows: Inline[][][] }
  | { type: 'rule' };

export interface ListItem {
  /** `null` for a plain item, otherwise the state of a `[ ]` / `[x]` task. */
  checked: boolean | null;
  /** Position of a task among all tasks of the text (document order), for `toggleTask()`. */
  task?: number;
  children: Block[];
}

/**
 * Inline nodes with everything that is clickable or big drawn as plain formatted text: links keep their label,
 * wiki links their alias or name, dice codes their label, pictures and embeds their alt text. For previews inside
 * buttons and list rows, where a link would nest a control in a control.
 */
export function flattenInline(nodes: Inline[]): Inline[] {
  return nodes.map((n): Inline => {
    switch (n.type) {
      case 'link':
      case 'bold':
      case 'italic':
      case 'strike':
      case 'mark':
        return n.type === 'link'
          ? { type: 'text', text: inlineText(n.children) }
          : { ...n, children: flattenInline(n.children) };
      case 'wikilink':
        return { type: 'text', text: n.alias || n.heading || n.target };
      case 'roll':
        return { type: 'text', text: n.label || n.notation };
      case 'use':
        return { type: 'text', text: spendText(n.use) };
      case 'image':
        return { type: 'text', text: n.alt };
      case 'embed':
        return { type: 'text', text: n.target };
      default:
        return n;
    }
  });
}

/** Anchor id of a heading: lower case, punctuation dropped, spaces turned into `-`. */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
}

/** Compares a heading from a link (`[[Note#Heading]]`) with a real heading, ignoring case and punctuation. */
export function sameHeading(a: string, b: string): boolean {
  return slugify(a) === slugify(b);
}

/** Plain text of inline nodes (heading ids, alt texts). */
export function inlineText(nodes: Inline[]): string {
  return nodes
    .map((n) => {
      switch (n.type) {
        case 'text':
        case 'code':
          return n.text;
        case 'roll':
          return n.label || n.notation;
        case 'use':
          return spendText(n.use);
        case 'wikilink':
          return n.alias || n.heading || n.target;
        case 'image':
          return n.alt;
        case 'embed':
        case 'break':
          return '';
        default:
          return inlineText(n.children);
      }
    })
    .join('');
}

// ---- Inline ----

const ESCAPABLE = /\\([\\`*_{}[\]()#+\-.!|~=<>])/;

/** Candidate constructs, tried in this order at the same position. */
const INLINE_RULES: { re: RegExp; make: (m: RegExpExecArray) => Inline | null }[] = [
  {
    re: /`([^`\n]+)`/,
    make: (m) => {
      const roll = parseRollCode(m[1]);
      if (roll) return { type: 'roll', dice: roll.dice, notation: roll.notation, label: roll.label ?? '' };
      const use = parseUseCode(m[1]);
      return use ? { type: 'use', use } : { type: 'code', text: m[1] };
    },
  },
  { re: ESCAPABLE, make: (m) => ({ type: 'text', text: m[1] }) },
  { re: /!\[\[([^\]\n]+)\]\]/, make: (m) => ({ type: 'embed', target: m[1].split('|')[0].trim() }) },
  {
    re: /\[\[([^\]\n]*)\]\]/,
    make: (m) => {
      const [rawTarget, ...aliasParts] = m[1].split('|');
      const [target, ...headingParts] = rawTarget.split('#');
      return {
        type: 'wikilink',
        target: target.trim(),
        heading: headingParts.join('#').trim(),
        alias: aliasParts.join('|').trim(),
      };
    },
  },
  {
    re: /!\[([^\]\n]*)\]\((?:<([^>\n]*)>|([^)\s]*))(?:\s+"[^"\n]*")?\)/,
    make: (m) => ({ type: 'image', alt: m[1], src: m[2] ?? m[3] ?? '' }),
  },
  {
    // A library link may have spaces in the name without brackets or encoding: `[the gamble](library:Goblin Gamble)`.
    re: /\[((?:[^\][\n]|\[[^\]\n]*\])*)\]\((library:[^)<>\n]*\s[^)<>\n]*)\)/i,
    make: (m) => ({ type: 'link', href: m[2].trim(), children: parseInline(m[1]) }),
  },
  {
    re: /\[((?:[^\][\n]|\[[^\]\n]*\])*)\]\((?:<([^>\n]*)>|([^)\s]*))(?:\s+"[^"\n]*")?\)/,
    make: (m) => ({ type: 'link', href: m[2] ?? m[3] ?? '', children: parseInline(m[1]) }),
  },
  {
    re: /<(https?:\/\/[^>\s]+)>/,
    make: (m) => ({ type: 'link', href: m[1], children: [{ type: 'text', text: m[1] }] }),
  },
  { re: /\*\*(?=\S)(.+?)(?<=\S)\*\*/, make: (m) => ({ type: 'bold', children: parseInline(m[1]) }) },
  { re: /__(?=\S)(.+?)(?<=\S)__(?!\w)/, make: (m) => ({ type: 'bold', children: parseInline(m[1]) }) },
  { re: /~~(?=\S)(.+?)(?<=\S)~~/, make: (m) => ({ type: 'strike', children: parseInline(m[1]) }) },
  { re: /==(?=\S)(.+?)(?<=\S)==/, make: (m) => ({ type: 'mark', children: parseInline(m[1]) }) },
  { re: /\*(?=[^\s*])(.+?)(?<=[^\s*])\*/, make: (m) => ({ type: 'italic', children: parseInline(m[1]) }) },
  { re: /(?<!\w)_(?=[^\s_])(.+?)(?<=[^\s_])_(?!\w)/, make: (m) => ({ type: 'italic', children: parseInline(m[1]) }) },
  {
    re: /(?<![\w/])(https?:\/\/[^\s<>)\]]+[^\s<>)\].,;:!?'"])/,
    make: (m) => ({ type: 'link', href: m[1], children: [{ type: 'text', text: m[1] }] }),
  },
  { re: / {2,}\n|\n/, make: () => ({ type: 'break' }) },
];

/** Parses the inline constructs of one text (a paragraph, a heading, a table cell). */
export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  let rest = src;
  const pushText = (text: string) => {
    if (!text) return;
    const last = out[out.length - 1];
    if (last?.type === 'text') last.text += text;
    else out.push({ type: 'text', text });
  };
  while (rest) {
    let best: { index: number; length: number; node: Inline } | null = null;
    for (const rule of INLINE_RULES) {
      const m = rule.re.exec(rest);
      if (!m || (best && m.index >= best.index)) continue;
      const node = rule.make(m);
      if (node) best = { index: m.index, length: m[0].length, node };
      if (best?.index === 0) break;
    }
    if (!best) {
      pushText(rest);
      break;
    }
    pushText(rest.slice(0, best.index));
    if (best.node.type === 'text') pushText(best.node.text);
    else out.push(best.node);
    rest = rest.slice(best.index + best.length);
  }
  return out;
}

// ---- Blocks ----

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([^\s`]*)/;
const HEADING = /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const RULE = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
const QUOTE = /^ {0,3}>\s?/;
const LIST_ITEM = /^( *)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const TABLE_SEPARATOR = /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/;

function splitRow(line: string): string[] {
  // The same split as the table editor: `\|` and the `|` of a `[[link|text]]` do not end a cell.
  return splitCells(line).map((c) => c.replace(/\\\|/g, '|'));
}

function startsBlock(line: string, next?: string): boolean {
  return (
    FENCE.test(line) ||
    HEADING.test(line) ||
    RULE.test(line) ||
    QUOTE.test(line) ||
    LIST_ITEM.test(line) ||
    (line.includes('|') && next !== undefined && TABLE_SEPARATOR.test(next) && next.includes('-'))
  );
}

/** Strips `n` columns of leading spaces (tabs count as 4). */
function dedent(line: string, n: number): string {
  const spaces = line.replace(/\t/g, '    ');
  let i = 0;
  while (i < n && spaces[i] === ' ') i++;
  return spaces.slice(i);
}

/** Parses markdown text into blocks. Front matter (`---` … `---` at the very top) is skipped. */
export function parseMarkdown(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  let from = 0;
  if (lines[0]?.trim() === '---') {
    const end = lines.findIndex((l, i) => i > 0 && /^(---|\.\.\.)\s*$/.test(l));
    if (end > 0) from = end + 1;
  }
  const ids = new Map<string, number>();
  return parseBlocks(lines.slice(from), ids);
}

/** Key of the task counter in the map that otherwise counts heading ids (a heading slug never contains a NUL). */
const TASK_COUNTER = '\0tasks';

function parseBlocks(lines: string[], ids: Map<string, number>): Block[] {
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      const marker = fence[1];
      const body: string[] = [];
      i++;
      while (i < lines.length && !new RegExp(`^ {0,3}${marker[0]}{${marker.length},}\\s*$`).test(lines[i]))
        body.push(lines[i++]);
      i++; // closing fence (or the end of the text)
      blocks.push({ type: 'code', lang: fence[2], text: body.join('\n') });
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      const children = parseInline(heading[2]);
      const base = slugify(inlineText(children)) || 'section';
      const count = ids.get(base) ?? 0;
      ids.set(base, count + 1);
      blocks.push({ type: 'heading', level: heading[1].length, children, id: count ? `${base}-${count}` : base });
      i++;
      continue;
    }

    if (RULE.test(line)) {
      blocks.push({ type: 'rule' });
      i++;
      continue;
    }

    if (QUOTE.test(line)) {
      const inner: string[] = [];
      while (i < lines.length && lines[i].trim() && (QUOTE.test(lines[i]) || !startsBlock(lines[i]))) {
        inner.push(lines[i].replace(QUOTE, ''));
        i++;
      }
      blocks.push({ type: 'quote', children: parseBlocks(inner, ids) });
      continue;
    }

    const item = LIST_ITEM.exec(line);
    if (item) {
      const ordered = /\d/.test(item[2]);
      const baseIndent = item[1].replace(/\t/g, '    ').length;
      const items: ListItem[] = [];
      const start = ordered ? parseInt(item[2], 10) : 1;
      while (i < lines.length) {
        const m = LIST_ITEM.exec(lines[i]);
        if (!m || m[1].replace(/\t/g, '    ').length !== baseIndent || /\d/.test(m[2]) !== ordered) break;
        const content = m[3];
        const innerLines: string[] = [];
        const markerWidth = m[0].length - content.length;
        i++;
        // Continuation lines: more indented than the marker, or blank lines followed by such a line.
        while (i < lines.length) {
          const next = lines[i];
          if (!next.trim()) {
            const after = lines.slice(i + 1).find((l) => l.trim());
            if (after !== undefined && after.replace(/\t/g, '    ').search(/\S/) > baseIndent) {
              innerLines.push('');
              i++;
              continue;
            }
            break;
          }
          const indent = next.replace(/\t/g, '    ').search(/\S/);
          if (indent > baseIndent) {
            innerLines.push(dedent(next, Math.min(markerWidth, indent)));
            i++;
          } else break;
        }
        const task = /^\[([ xX])\]\s+(.*)$/.exec(content);
        const first = task ? task[2] : content;
        // Tasks are numbered in document order (parents before their nested tasks); the counter lives in `ids`.
        const taskNumber = task ? (ids.get(TASK_COUNTER) ?? 0) : undefined;
        if (task) ids.set(TASK_COUNTER, (taskNumber ?? 0) + 1);
        items.push({
          checked: task ? task[1] !== ' ' : null,
          ...(taskNumber !== undefined ? { task: taskNumber } : {}),
          children: parseBlocks([first, ...innerLines], ids),
        });
      }
      blocks.push({ type: 'list', ordered, start, items });
      continue;
    }

    if (
      line.includes('|') &&
      lines[i + 1] !== undefined &&
      TABLE_SEPARATOR.test(lines[i + 1]) &&
      lines[i + 1].includes('-')
    ) {
      const head = splitRow(line).map(parseInline);
      const align = splitRow(lines[i + 1]).map((c) =>
        c.startsWith(':') && c.endsWith(':')
          ? ('center' as const)
          : c.endsWith(':')
            ? ('right' as const)
            : c.startsWith(':')
              ? ('left' as const)
              : null,
      );
      i += 2;
      const rows: Inline[][][] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|'))
        rows.push(splitRow(lines[i++]).map(parseInline));
      blocks.push({ type: 'table', head, align, rows });
      continue;
    }

    // Paragraph: runs until a blank line or the start of another block.
    const para: string[] = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !startsBlock(lines[i], lines[i + 1])) para.push(lines[i++]);
    blocks.push({ type: 'paragraph', children: parseInline(para.map((l) => l.trim()).join('\n')) });
  }
  return blocks;
}

/**
 * The text with task number `n` (see `ListItem.task`) checked or unchecked, or null when there is no such task.
 * Tasks in fenced code blocks and in the front matter don't count, as for the parser.
 */
export function toggleTask(text: string, n: number): string | null {
  const lines = text.split('\n');
  let from = 0;
  if (lines[0]?.trim() === '---') {
    const end = lines.findIndex((l, i) => i > 0 && /^(---|\.\.\.)\s*$/.test(l.replace(/\r$/, '')));
    if (end > 0) from = end + 1;
  }
  let fence: string | null = null;
  let count = 0;
  for (let i = from; i < lines.length; i++) {
    const line = lines[i];
    const f = /^\s*(?:>\s*)*(`{3,}|~{3,})/.exec(line);
    if (f) {
      if (!fence) fence = f[1][0];
      else if (f[1][0] === fence) fence = null;
      continue;
    }
    if (fence) continue;
    const m = /^(\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\]\s)/.exec(line);
    if (!m) continue;
    if (count++ === n) {
      lines[i] = m[1] + (m[2] === ' ' ? 'x' : ' ') + line.slice(m[1].length + 1);
      return lines.join('\n');
    }
  }
  return null;
}

/** Headings of a text with their anchor ids (for `[[Note#Heading]]` links). */
export function headingsOf(blocks: Block[]): { text: string; id: string }[] {
  const out: { text: string; id: string }[] = [];
  const walk = (list: Block[]) => {
    for (const b of list) {
      if (b.type === 'heading') out.push({ text: inlineText(b.children), id: b.id });
      else if (b.type === 'quote') walk(b.children);
      else if (b.type === 'list') b.items.forEach((it) => walk(it.children));
    }
  };
  walk(blocks);
  return out;
}

/** Colour family of a callout type (`> [!warning]`); unknown types look like a note. */
export function calloutFamily(type: string): 'note' | 'tip' | 'warning' | 'danger' | 'quote' {
  const t = type.toLowerCase();
  if (['tip', 'success', 'check', 'done', 'hint', 'important'].includes(t)) return 'tip';
  if (['warning', 'caution', 'attention', 'question', 'help', 'faq'].includes(t)) return 'warning';
  if (['danger', 'error', 'failure', 'fail', 'missing', 'bug'].includes(t)) return 'danger';
  if (['quote', 'cite'].includes(t)) return 'quote';
  return 'note';
}

/**
 * Obsidian's callout: a quote whose first line is `[!type] Title`. Returns its type, the title (empty when the line
 * has none, then the type is the title) and the rest of the quote; null for an ordinary quote.
 */
export function calloutOf(quote: Extract<Block, { type: 'quote' }>): {
  type: string;
  /** `-` for a callout that starts folded, `+` for a foldable one that starts open, `''` for a fixed one. */
  fold: '' | '+' | '-';
  family: ReturnType<typeof calloutFamily>;
  label: string;
  title: Inline[];
  body: Block[];
} | null {
  const [first, ...rest] = quote.children;
  if (first?.type !== 'paragraph') return null;
  const [head, ...tail] = first.children;
  if (head?.type !== 'text') return null;
  const m = /^\[!([A-Za-z0-9_-]+)\]([+-]?)[ \t]*(.*)$/.exec(head.text);
  if (!m) return null;
  const title: Inline[] = m[3] ? [{ type: 'text', text: m[3] }] : [];
  // The title is the rest of the first line: up to the first line break of the paragraph.
  const breakAt = tail.findIndex((n) => n.type === 'break');
  const titleNodes = breakAt < 0 ? tail : tail.slice(0, breakAt);
  const more = breakAt < 0 ? [] : tail.slice(breakAt + 1);
  return {
    type: m[1].toLowerCase(),
    fold: m[2] as '' | '+' | '-',
    family: calloutFamily(m[1]),
    label: m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase(),
    title: [...title, ...titleNodes],
    body: [...(more.length ? [{ type: 'paragraph' as const, children: more }] : []), ...rest],
  };
}
