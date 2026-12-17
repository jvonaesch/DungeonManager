import type { TabOpen } from '../workspace/workspaceStore';
import { parseRollCode } from '../dice/rollCode';
import { parseUseCode, spendText } from '../uses/useCode';
import { formatNotation } from '../dice/notation';
import { syntaxTree } from '@codemirror/language';
import { RangeSetBuilder, StateEffect, type EditorState, type Range, type Text } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from '@codemirror/view';
import type { SyntaxNode } from '@lezer/common';
import { isLibraryTarget, parseLibraryTarget, resolveLibraryTarget } from '../library/libraryRef';
import { classifyHref, resolvePathTarget, resolveWikiTarget } from './links';
import { previewAttributes } from './linkPreview';
import { FoldToggle, foldEffect, isFolded, foldMarker, unfoldEffect } from './calloutFold';
import { EmbedWidget, PictureWidget, RollWidget, UseWidget, pictureOf } from './editorWidgets';
import { embedOf } from './embeds';
import { calloutFamily } from './markdown';

/**
 * "Live preview" for the markdown editor, in the style of Obsidian: the text stays plain markdown, but it is drawn
 * styled while you type. Headings are large, bold, italic, links, lists and quotes look like their rendered form,
 * and the markdown symbols (`**`, `#`, `[[`, …) are hidden on every line the cursor is not on (and shown dimmed on
 * the lines it is on). `> [!note]` quotes are drawn as callout boxes. Nothing here changes the text.
 * The look is in `src/styles/text.css`. See docs/ui/Text View.md#Live editing
 */

/** What the decorations need to know about the campaign: which files exist (for missing `[[links]]`). */
export interface LiveContext {
  files: string[];
  path: string;
  /** Follows a link (the title of an embedded panel opens its file). */
  open?: (target: string, heading: string, newTab?: TabOpen) => void;
}

/** Sent to redraw after the context changed (files added or removed). */
export const refreshLive = StateEffect.define<null>();

/** Width in em of one leading space of a list line (nesting step per column). */
const LIST_COLUMN = 0.75;

const hide = Decoration.replace({});
/** Hidden symbols of an inline element: not atomic, so arrow keys step through them one letter at a time. */
const hideInline = Decoration.replace({ inlineSyntax: true });
const syntaxMark = Decoration.mark({ class: 'cm-md-syntax' });

class TextWidget extends WidgetType {
  constructor(
    readonly text: string,
    readonly className: string,
  ) {
    super();
  }
  eq(other: TextWidget) {
    return other.text === this.text && other.className === this.className;
  }
  toDOM() {
    const span = document.createElement('span');
    span.className = this.className;
    span.textContent = this.text;
    return span;
  }
  /** Bullets and callout labels are plain text: a click on them is handled by the editor (cursor beside them). */
  ignoreEvent() {
    return false;
  }
}

/** `[ ]` / `[x]` of a task, drawn as a checkbox that toggles the marker in the text. */
class CheckboxWidget extends WidgetType {
  constructor(
    readonly checked: boolean,
    readonly from: number,
  ) {
    super();
  }
  eq(other: CheckboxWidget) {
    return other.checked === this.checked && other.from === this.from;
  }
  toDOM(view: EditorView) {
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.className = 'cm-md-checkbox';
    box.checked = this.checked;
    box.setAttribute('aria-label', 'Task');
    box.addEventListener('mousedown', (e) => e.preventDefault());
    box.addEventListener('click', (e) => {
      e.preventDefault();
      view.dispatch({
        changes: { from: this.from + 1, to: this.from + 2, insert: this.checked ? ' ' : 'x' },
      });
    });
    return box;
  }
  ignoreEvent() {
    return true;
  }
}

/** End position of a `---` front matter block at the very top (0 without one). */
export function frontMatterEnd(doc: Text): number {
  if (doc.lines < 2 || doc.line(1).text.trim() !== '---') return 0;
  for (let n = 2; n <= doc.lines; n++) if (/^(---|\.\.\.)\s*$/.test(doc.line(n).text)) return doc.line(n).to;
  return 0;
}

const CALLOUT = /^((?:\s*>)+\s*)\[!([A-Za-z0-9_-]+)\]([+-]?)\s*(.*)$/;

/** `> [!note] Title` → its type, where the `[!note]` marker sits in the line and whether a title follows. */
export function calloutOfLine(text: string): { type: string; start: number; end: number; hasTitle: boolean } | null {
  const m = CALLOUT.exec(text);
  if (!m) return null;
  const start = m[1].length;
  return { type: m[2].toLowerCase(), start, end: text.length - m[4].length, hasTitle: m[4].trim() !== '' };
}

const WIKILINK = /(!?)\[\[([^\]\n]*)\]\]/g;
const HIGHLIGHT = /==(?=\S)(.+?)(?<=\S)==/g;
/** `[text](library:Name with spaces)`: the markdown parser does not see a link when the address has spaces. */
const SPACED_LIBRARY_LINK = /\[([^\][\n]+)\]\((library:[^)<>\n]*\s[^)<>\n]*)\)/gi;

/** `inline`: one-line fields (names): only bold, italic, strikethrough, highlights, code and links are drawn. */
export interface LiveOptions {
  inline?: boolean;
}

function build(view: EditorView, ctx: () => LiveContext, options: LiveOptions = {}): DecorationSet {
  const inlineOnly = !!options.inline;
  const { state } = view;
  const doc = state.doc;
  const { files, path, open: openLink } = ctx();
  const out: Range<Decoration>[] = [];

  // Lines the cursor or selection touches show their markdown symbols (only while the editor has the focus).
  const active = new Set<number>();
  if (view.hasFocus)
    for (const r of state.selection.ranges)
      for (let n = doc.lineAt(r.from).number; n <= doc.lineAt(r.to).number; n++) active.add(n);
  const isActive = (pos: number) => active.has(doc.lineAt(pos).number);
  // Inline elements (bold, links, code, …) show their symbols only while the cursor or selection touches the element
  // itself, not for the whole line. Touching includes the cursor right at either edge.
  const touched = (from: number, to: number) =>
    view.hasFocus && state.selection.ranges.some((r) => r.from <= to && r.to >= from);

  const fmEnd = frontMatterEnd(doc);
  const lineDeco = (pos: number, cls: string) => out.push(Decoration.line({ class: cls }).range(doc.lineAt(pos).from));
  const syntax = (from: number, to: number, extra = 0, element?: { from: number; to: number }) => {
    if (from >= to) return;
    if (element ? touched(element.from, element.to) : isActive(from)) out.push(syntaxMark.range(from, to));
    else out.push((element ? hideInline : hide).range(from, Math.min(to + extra, doc.lineAt(from).to)));
  };

  if (fmEnd) for (let n = 1; n <= doc.lineAt(fmEnd).number; n++) lineDeco(doc.line(n).from, 'cm-md-frontmatter');

  // Block nodes that reach into two visible ranges (around a fold) are drawn once.
  const done = new Set<string>();
  const once = (name: string, from: number) => !done.has(`${name}:${from}`) && !!done.add(`${name}:${from}`);
  const codeLines = new Set<number>();
  const inlineCode: [number, number][] = [];
  const wikiRanges: [number, number][] = [];
  const insideWiki = (from: number, to: number) => wikiRanges.some(([a, b]) => from >= a && to <= b);
  const tree = syntaxTree(state);

  // Wiki links and highlights are not markdown syntax the parser knows, they are found per line.
  const wikiAndHighlights = (from: number, to: number) => {
    for (let n = doc.lineAt(from).number; n <= doc.lineAt(to).number; n++) {
      const line = doc.line(n);
      if (line.to <= fmEnd || codeLines.has(n)) continue;
      const text = line.text;
      const inCode = (a: number, b: number) => inlineCode.some(([x, y]) => a >= x && b <= y);
      for (const m of text.matchAll(WIKILINK)) {
        const a = line.from + m.index;
        const b = a + m[0].length;
        if (inCode(a, b)) continue;
        const embed = m[1].length;
        const raw = m[2];
        const pipe = raw.indexOf('|');
        const [target, ...headingParts] = (pipe < 0 ? raw : raw.slice(0, pipe)).split('#');
        const name = target.trim();
        const heading = headingParts.join('#').trim();
        if (embed && !inlineOnly && !touched(a, b)) {
          const picture = pictureOf(name, true, { files, path });
          if (picture) {
            out.push(Decoration.replace({ widget: new PictureWidget(picture, name) }).range(a, b));
            continue;
          }
          const target = raw.trim() && embedOf(raw, files, path);
          if (target) {
            const follow = (t: { file: string; heading: string }, newTab: TabOpen) =>
              openLink?.(t.file, t.heading, newTab);
            out.push(Decoration.replace({ widget: new EmbedWidget(target, follow) }).range(a, b));
            continue;
          }
        }
        const found = !name
          ? 'self'
          : isLibraryTarget(name)
            ? resolveLibraryTarget(name)
            : resolveWikiTarget(name, files, path);
        const open = a + embed + 2;
        const cls = `cm-md-link cm-md-wikilink${found ? '' : ' cm-md-link--missing'}`;
        const attributes = {
          'data-link-kind': 'wiki',
          'data-link-target': name,
          'data-link-heading': heading,
          ...previewAttributes(
            !found
              ? null
              : found === 'self'
                ? { file: path, heading }
                : typeof found === 'string'
                  ? { file: found, heading }
                  : { library: name },
          ),
        };
        const showAlias = pipe >= 0 && !touched(a, b);
        // `[[library:spell/Water Walk]]` without alias shows just the name: the prefix is hidden like an alias target.
        const libName = pipe < 0 && !embed && isLibraryTarget(name) ? parseLibraryTarget(name)?.name : undefined;
        const prefixEnd = libName && !touched(a, b) ? raw.lastIndexOf(libName) : -1;
        const shownFrom = showAlias ? open + pipe + 1 : prefixEnd > 0 ? open + prefixEnd : open;
        syntax(a, open, 0, { from: a, to: b });
        if (shownFrom > open) out.push(hideInline.range(open, shownFrom));
        if (shownFrom < b - 2) out.push(Decoration.mark({ class: cls, attributes }).range(shownFrom, b - 2));
        syntax(b - 2, b, 0, { from: a, to: b });
      }
      for (const m of text.matchAll(SPACED_LIBRARY_LINK)) {
        const a = line.from + m.index;
        const b = a + m[0].length;
        if (inCode(a, b) || insideWiki(a, b)) continue;
        const href = m[2].trim();
        const textEnd = a + 1 + m[1].length;
        syntax(a, a + 1, 0, { from: a, to: b });
        out.push(
          Decoration.mark({
            class: `cm-md-link${resolveLibraryTarget(href) ? '' : ' cm-md-link--missing'}`,
            attributes: {
              'data-link-kind': 'markdown',
              'data-link-target': href,
              'data-link-heading': '',
              ...previewAttributes({ library: href }),
            },
          }).range(a + 1, textEnd),
        );
        out.push((touched(a, b) ? syntaxMark : hideInline).range(textEnd, b));
      }
      for (const m of text.matchAll(HIGHLIGHT)) {
        const a = line.from + m.index;
        const b = a + m[0].length;
        if (inCode(a, b) || insideWiki(a, b)) continue;
        syntax(a, a + 2, 0, { from: a, to: b });
        out.push(Decoration.mark({ class: 'cm-md-mark' }).range(a + 2, b - 2));
        syntax(b - 2, b, 0, { from: a, to: b });
      }
    }
  };

  for (const { from, to } of view.visibleRanges) {
    // Pass 1: where code is, so nothing inside it is styled as markdown.
    tree.iterate({
      from,
      to,
      enter: (node) => {
        if (node.name === 'FencedCode' || node.name === 'CodeBlock')
          for (let n = doc.lineAt(node.from).number; n <= doc.lineAt(node.to).number; n++) codeLines.add(n);
        else if (node.name === 'InlineCode') inlineCode.push([node.from, node.to]);
      },
    });
    for (let n = doc.lineAt(from).number; n <= doc.lineAt(to).number; n++) {
      const line = doc.line(n);
      if (line.to <= fmEnd || codeLines.has(n)) continue;
      for (const m of line.text.matchAll(WIKILINK))
        wikiRanges.push([line.from + m.index, line.from + m.index + m[0].length]);
    }

    tree.iterate({
      from,
      to,
      enter: (ref) => {
        const { name } = ref;
        if (name === 'Document') return;
        if (ref.from < fmEnd) return false;
        // The `_` in `[[snake_case]]` is not an emphasis mark.
        if (insideWiki(ref.from, ref.to) && name !== 'Link') return false;
        const node = ref.node;
        // One-line fields: block elements, pictures and roll buttons stay plain text.
        if (
          inlineOnly &&
          /^(?:ATX|Setext)Heading|^(?:HeaderMark|Blockquote|QuoteMark|ListMark|TaskMarker|FencedCode|CodeBlock|HorizontalRule|Table|Image)$/.test(
            name,
          )
        )
          return false;
        const heading = /^(?:ATX|Setext)Heading([1-6])$/.exec(name);
        if (heading) {
          if (!once(name, ref.from)) return;
          const first = doc.lineAt(ref.from).number;
          const last = name.startsWith('Setext') ? doc.lineAt(ref.to).number - 1 : first;
          for (let n = first; n <= Math.max(first, last); n++)
            lineDeco(doc.line(n).from, `cm-md-h cm-md-h${heading[1]}`);
          return;
        }
        switch (name) {
          case 'HeaderMark':
            if (node.parent?.name.startsWith('Setext')) out.push(syntaxMark.range(ref.from, ref.to));
            else syntax(ref.from, ref.to, 1);
            return;
          case 'StrongEmphasis':
            out.push(Decoration.mark({ class: 'cm-md-strong' }).range(ref.from, ref.to));
            return;
          case 'Emphasis':
            out.push(Decoration.mark({ class: 'cm-md-em' }).range(ref.from, ref.to));
            return;
          case 'Strikethrough':
            out.push(Decoration.mark({ class: 'cm-md-strike' }).range(ref.from, ref.to));
            return;
          case 'InlineCode': {
            const roll = inlineOnly ? null : parseRollCode(doc.sliceString(ref.from, ref.to).replace(/^`+|`+$/g, ''));
            // Away from the cursor the code is drawn as the roll button; on the cursor's line it stays editable.
            if (roll && !inlineOnly && !touched(ref.from, ref.to)) {
              out.push(
                Decoration.replace({ widget: new RollWidget(roll.dice, roll.notation, roll.label ?? '') }).range(
                  ref.from,
                  ref.to,
                ),
              );
              return false;
            }
            const use =
              roll || inlineOnly ? null : parseUseCode(doc.sliceString(ref.from, ref.to).replace(/^`+|`+$/g, ''));
            if (use && !touched(ref.from, ref.to)) {
              out.push(Decoration.replace({ widget: new UseWidget(spendText(use)) }).range(ref.from, ref.to));
              return false;
            }
            out.push(
              Decoration.mark(
                roll
                  ? {
                      class: 'cm-md-code cm-md-roll',
                      attributes: {
                        'data-roll': roll.notation,
                        'data-roll-label': roll.label ?? '',
                        title: `Roll ${formatNotation(roll.dice)} (Ctrl or Cmd-click on the line you are editing)`,
                      },
                    }
                  : { class: 'cm-md-code' },
              ).range(ref.from, ref.to),
            );
            return;
          }
          case 'EmphasisMark':
          case 'StrikethroughMark':
            syntax(ref.from, ref.to, 0, node.parent ?? undefined);
            return;
          case 'CodeMark':
            if (node.parent?.name === 'InlineCode') syntax(ref.from, ref.to, 0, node.parent);
            return;
          case 'Link':
          case 'Image':
            link(node, name === 'Image');
            return;
          case 'URL':
            if (!['Link', 'Image'].includes(node.parent?.name ?? ''))
              out.push(
                Decoration.mark({
                  class: 'cm-md-link',
                  attributes: {
                    'data-link-kind': 'markdown',
                    'data-link-target': doc.sliceString(ref.from, ref.to),
                    'data-link-heading': '',
                  },
                }).range(ref.from, ref.to),
              );
            return;
          case 'Blockquote':
            if (!once(name, ref.from)) return;
            quote(node);
            return;
          case 'QuoteMark':
            syntax(ref.from, ref.to, 1);
            return;
          case 'ListMark': {
            const task = !!node.parent?.getChild('Task');
            const bullet = node.parent?.parent?.name === 'BulletList';
            const active = isActive(ref.from);
            const line = doc.lineAt(ref.from);
            // Hanging indent: wrapped lines start under the item's text, not under the marker. The leading
            // whitespace is a fixed-width box so the inset does not depend on the font's space width.
            const lead = line.text.slice(0, ref.from - line.from);
            const cols = [...lead].reduce((n, c) => n + (c === '\t' ? 4 : 1), 0);
            let inset = `${cols * LIST_COLUMN}em`;
            if (cols > 0 && /^\s+$/.test(lead))
              out.push(
                Decoration.mark({
                  class: 'cm-md-list-indent',
                  attributes: { style: `width:${cols * LIST_COLUMN}em` },
                }).range(line.from, ref.from),
              );
            if (task && !active) {
              syntax(ref.from, ref.to, 1);
              inset += ' + 1.4em';
            } else if (bullet && !active) {
              const next = doc.sliceString(ref.to, ref.to + 1);
              out.push(
                Decoration.replace({ widget: new TextWidget('•', 'cm-md-bullet') }).range(
                  ref.from,
                  next === ' ' ? ref.to + 1 : ref.to,
                ),
              );
              inset += ' + 1.5em';
            } else {
              // Marker and the space after it share one fixed-width box, so the text starts at a known inset.
              const end = doc.sliceString(ref.to, ref.to + 1) === ' ' ? ref.to + 1 : ref.to;
              out.push(Decoration.mark({ class: 'cm-md-list-mark cm-md-list-box' }).range(ref.from, end));
              inset += ' + 1.5em';
            }
            out.push(
              Decoration.line({
                attributes: { style: `padding-left:calc(${inset});text-indent:calc(-1 * (${inset}))` },
              }).range(line.from),
            );
            // Lines that continue the item's paragraph (typed or pasted with a line break) share the inset.
            const para = node.parent?.getChild('Paragraph');
            if (para) {
              const last = doc.lineAt(para.to).number;
              for (let n = line.number + 1; n <= last; n++) {
                const more = doc.line(n);
                const ws = /^\s*/.exec(more.text)![0].length;
                if (ws > 0)
                  out.push(
                    Decoration.mark({ class: 'cm-md-list-indent', attributes: { style: 'width:0' } }).range(
                      more.from,
                      more.from + ws,
                    ),
                  );
                out.push(Decoration.line({ attributes: { style: `padding-left:calc(${inset})` } }).range(more.from));
              }
            }
            return;
          }
          case 'TaskMarker': {
            const checked = /x/i.test(doc.sliceString(ref.from, ref.to));
            if (isActive(ref.from)) out.push(syntaxMark.range(ref.from, ref.to));
            else
              out.push(Decoration.replace({ widget: new CheckboxWidget(checked, ref.from) }).range(ref.from, ref.to));
            return;
          }
          case 'FencedCode':
            if (!once(name, ref.from)) return;
            {
              const first = doc.lineAt(ref.from).number;
              const last = doc.lineAt(ref.to).number;
              for (let n = first; n <= last; n++)
                lineDeco(
                  doc.line(n).from,
                  `cm-md-codeblock${n === first ? ' cm-md-codeblock-first' : ''}${n === last ? ' cm-md-codeblock-last' : ''}`,
                );
              return;
            }
          case 'HorizontalRule':
            if (!once(name, ref.from)) return;
            lineDeco(ref.from, `cm-md-hr${isActive(ref.from) ? ' cm-md-hr--active' : ''}`);
            return;
          case 'Table':
            if (!once(name, ref.from)) return;
            for (let n = doc.lineAt(ref.from).number; n <= doc.lineAt(ref.to).number; n++)
              lineDeco(doc.line(n).from, 'cm-md-table');
            return;
        }
      },
    });
    wikiAndHighlights(from, to);
  }

  /** `[text](url)`: the text is the link, `[` and `](url)` are the symbols. Links without a URL are left alone. */
  function link(node: SyntaxNode, image: boolean) {
    const marks = node.getChildren('LinkMark');
    const url = node.getChild('URL');
    if (!url || marks.length < 3) return;
    const open = marks[0];
    const close = marks.find((m) => m.from >= open.to && doc.sliceString(m.from, m.to) === ']') ?? marks[1];
    const href = doc.sliceString(url.from, url.to).replace(/^<|>$/g, '');
    if (image && !touched(node.from, node.to)) {
      const picture = pictureOf(href, false, { files, path });
      if (picture) {
        const alt = doc.sliceString(open.to, Math.max(open.to, close.from));
        out.push(Decoration.replace({ widget: new PictureWidget(picture, alt) }).range(node.from, node.to));
        return;
      }
    }
    syntax(open.from, open.to, 0, node);
    if (open.to >= close.from) return;
    if (!image) {
      const kind = classifyHref(href);
      const attributes = {
        'data-link-kind': 'markdown',
        'data-link-target': href,
        'data-link-heading': '',
        ...previewAttributes(
          kind.kind === 'file'
            ? { file: resolvePathTarget(kind.path, files, path), heading: kind.heading }
            : kind.kind === 'library'
              ? { library: kind.target }
              : null,
        ),
      };
      const known =
        kind.kind === 'file'
          ? !!resolvePathTarget(kind.path, files, path)
          : kind.kind === 'library'
            ? !!resolveLibraryTarget(kind.target)
            : kind.kind !== 'unsafe';
      out.push(
        Decoration.mark({ class: `cm-md-link${known ? '' : ' cm-md-link--missing'}`, attributes }).range(
          open.to,
          close.from,
        ),
      );
    } else out.push(Decoration.mark({ class: 'cm-md-image' }).range(open.to, close.from));
    // `](url "title")` as one piece.
    const tail = node.to;
    if (touched(node.from, node.to)) {
      out.push(syntaxMark.range(close.from, tail));
    } else if (doc.lineAt(close.from).number === doc.lineAt(tail).number) {
      out.push(hideInline.range(close.from, tail));
    }
  }

  /** Quotes: a bar at the left, or a box when the first line is `[!type]` (a callout). */
  function quote(node: SyntaxNode) {
    const first = doc.lineAt(node.from).number;
    const last = doc.lineAt(node.to).number;
    const callout = calloutOfLine(doc.line(first).text);
    if (!callout) {
      for (let n = first; n <= last; n++) lineDeco(doc.line(n).from, 'cm-md-quote');
      return;
    }
    const family = calloutFamily(callout.type);
    const foldable = foldMarker(state, first) !== null;
    const folded = foldable && isFolded(state, doc.line(first).to);
    for (let n = first; n <= last; n++)
      lineDeco(
        doc.line(n).from,
        `cm-md-callout cm-md-callout--${family}${n === first ? ' cm-md-callout-first' : ''}${n === last || (folded && n === first) ? ' cm-md-callout-last' : ''}`,
      );
    const line = doc.line(first);
    const a = line.from + callout.start;
    const b = line.from + callout.end;
    if (isActive(a)) out.push(syntaxMark.range(a, b));
    else if (callout.hasTitle) out.push(hide.range(a, b));
    else {
      const label = callout.type.charAt(0).toUpperCase() + callout.type.slice(1);
      out.push(Decoration.replace({ widget: new TextWidget(label, 'cm-md-callout-label') }).range(a, b));
    }
    if (callout.hasTitle && b < line.to) out.push(Decoration.mark({ class: 'cm-md-callout-title' }).range(b, line.to));
    if (foldable) out.push(Decoration.widget({ widget: new FoldToggle(folded, line.to), side: 1 }).range(line.to));
  }

  return Decoration.set(out, true);
}

/** The live preview extension. `ctx` is read on every redraw, send `refreshLive` when it changes. */
export function livePreview(ctx: () => LiveContext, options: LiveOptions = {}) {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = build(view, ctx, options);
      }
      update(update: ViewUpdate) {
        if (
          update.docChanged ||
          update.selectionSet ||
          update.viewportChanged ||
          update.focusChanged ||
          update.transactions.some((tr) =>
            tr.effects.some((e) => e.is(refreshLive) || e.is(foldEffect) || e.is(unfoldEffect)),
          )
        )
          this.decorations = build(update.view, ctx, options);
      }
    },
    {
      decorations: (plugin) => plugin.decorations,
      // Arrow keys, Backspace and Delete step over line symbols and drawn widgets (replaced ranges only, never styled text) as one unit; the symbols of an inline
      // element (`[[`, `**`, `](url)`) are not atomic: the cursor entering them shows them, and they are walked letter by letter.
      provide: (plugin) =>
        EditorView.atomicRanges.of((view) => {
          const builder = new RangeSetBuilder<Decoration>();
          for (const it = (view.plugin(plugin)?.decorations ?? Decoration.none).iter(); it.value; it.next())
            if (it.value.point && !it.value.spec.inlineSyntax) builder.add(it.from, it.to, it.value);
          return builder.finish();
        }),
    },
  );
}

/**
 * The inline element (`[[wiki link]]`, `[text](url)`, image or inline code) around `pos`, or null. The live editor
 * uses it to know whether the cursor is in the element a click landed on.
 */
export function inlineElementAt(state: EditorState, pos: number): { from: number; to: number } | null {
  for (let node: SyntaxNode | null = syntaxTree(state).resolveInner(pos, 1); node; node = node.parent)
    if (['Link', 'Image', 'InlineCode'].includes(node.name)) return { from: node.from, to: node.to };
  const line = state.doc.lineAt(pos);
  for (const m of line.text.matchAll(WIKILINK)) {
    const from = line.from + m.index;
    const to = from + m[0].length;
    if (pos >= from && pos <= to) return { from, to };
  }
  return null;
}

/** Whether the cursor or selection touches the inline element at `pos` (its raw markdown is shown). */
export function cursorInElement(view: EditorView, pos: number): boolean {
  if (!view.hasFocus) return false;
  const el = inlineElementAt(view.state, pos);
  const line = view.state.doc.lineAt(pos).number;
  return view.state.selection.ranges.some((r) =>
    el ? r.from <= el.to && r.to >= el.from : view.state.doc.lineAt(r.head).number === line,
  );
}
