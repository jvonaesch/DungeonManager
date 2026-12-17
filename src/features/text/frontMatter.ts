/**
 * The front matter of a note (`---` … `---` at the very top), read as simple `key: value` lines, and the two keys the
 * app uses: `image` (a picture shown next to the title) and `tags` (a chip list). Everything else stays as typed;
 * writing a key only touches its own lines. See docs/ui/Text View.md#Front matter
 */
export interface FrontMatterEntry {
  key: string;
  /** The value as written (quotes and list brackets kept), or the items of a block list joined by ", ". */
  value: string;
}

interface Span {
  /** Lines of the whole text (0-based) of the opening `---` and of the closing one. */
  open: number;
  close: number;
}

function spanOf(lines: string[]): Span | null {
  if (lines[0]?.trim() !== '---') return null;
  const close = lines.findIndex((l, i) => i > 0 && /^(---|\.\.\.)\s*$/.test(l));
  return close > 0 ? { open: 0, close } : null;
}

/** The lines of one key: its `key:` line and the indented / `- ` lines below it. */
function keyRange(lines: string[], span: Span, key: string): { from: number; to: number } | null {
  const re = new RegExp(`^${key}\\s*:`, 'i');
  for (let i = span.open + 1; i < span.close; i++) {
    if (!re.test(lines[i])) continue;
    let to = i + 1;
    while (to < span.close && /^(\s+|-\s)/.test(lines[to])) to++;
    return { from: i, to };
  }
  return null;
}

/** The `key: value` entries of the front matter (nested YAML is shown as written, line by line). */
export function frontMatterEntries(text: string): FrontMatterEntry[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const span = spanOf(lines);
  if (!span) return [];
  const out: FrontMatterEntry[] = [];
  for (let i = span.open + 1; i < span.close; i++) {
    const m = /^([^\s#:][^:]*?)\s*:\s*(.*)$/.exec(lines[i]);
    if (!m) continue;
    const items: string[] = [];
    let j = i + 1;
    while (j < span.close && /^\s*-\s+/.test(lines[j])) items.push(lines[j++].replace(/^\s*-\s+/, '').trim());
    out.push({ key: m[1], value: items.length ? items.join(', ') : m[2].trim() });
    i = j - 1;
  }
  return out;
}

const unquote = (v: string) => v.trim().replace(/^(["'])(.*)\1$/, '$2');

/** What `image:` holds while the picture is switched on but none is chosen (the key stays, so the switch is remembered). */
export const NO_IMAGE = '-';

/** The note has an `image:` key, with or without a picture (see `NO_IMAGE`). */
export const hasImageKey = (text: string): boolean =>
  frontMatterEntries(text).some((e) => e.key.toLowerCase() === 'image');

/** The picture of a note: `image: portraits/dragon.png` (also `"[[dragon.png]]"`), or undefined. */
export function noteImage(text: string): string | undefined {
  const value = frontMatterEntries(text).find((e) => e.key.toLowerCase() === 'image')?.value;
  const path = value
    ? unquote(value)
        .replace(/^!?\[\[(.*?)(\|.*)?\]\]$/, '$1')
        .trim()
    : '';
  return path && path !== NO_IMAGE ? path : undefined;
}

/** Splits at commas outside quotes. */
function splitList(text: string): string[] {
  const out: string[] = [];
  let current = '';
  let quote: string | null = null;
  for (const ch of text) {
    if (quote) {
      if (ch === quote) quote = null;
      current += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === ',') {
      out.push(current);
      current = '';
    } else current += ch;
  }
  out.push(current);
  return out;
}

/** The tags of a note: `tags: [a, b]`, `tags: a, b` or a block list; a leading `#` is dropped. */
export function noteTags(text: string): string[] {
  const value = frontMatterEntries(text).find((e) => e.key.toLowerCase() === 'tags')?.value ?? '';
  return splitList(value.replace(/^\[(.*)\]$/, '$1'))
    .map((t) => unquote(t).replace(/^#/, '').trim())
    .filter(Boolean);
}

/**
 * The text with front matter `key` set to `value` (a list is written as `[a, b]`), or removed for undefined or an empty
 * list. A text without front matter gets one when something is set.
 */
export function setFrontMatterKey(text: string, key: string, value: string | string[] | undefined): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const empty = value === undefined || (Array.isArray(value) && value.length === 0) || value === '';
  const line = empty
    ? null
    : `${key}: ${Array.isArray(value) ? `[${value.map((t) => (/[,\][:#]/.test(t) ? JSON.stringify(t) : t)).join(', ')}]` : /[:#]|^\s|\s$/.test(value!) ? JSON.stringify(value) : value}`;
  const span = spanOf(lines);
  if (!span) {
    if (line === null) return text;
    return ['---', line, '---', ...lines].join('\n').replace(/\n/g, eol);
  }
  const range = keyRange(lines, span, key);
  if (range) lines.splice(range.from, range.to - range.from, ...(line === null ? [] : [line]));
  else if (line !== null) lines.splice(span.close, 0, line);
  // A front matter that became empty goes away.
  const after = spanOf(lines);
  if (after && after.close === 1) lines.splice(0, 2);
  return lines.join('\n').replace(/\n/g, eol);
}
