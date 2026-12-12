import { WidgetType, type EditorView } from '@codemirror/view';
import { useRoller } from '../dice/rollerStore';
import { useCampaign } from '../campaign/campaignStore';
import type { Inline } from './markdown';

import type { EmbedTarget } from './embeds';
import { mountEmbed, mountRoll } from './mountEmbed';
import type { DiceRoll } from '../dice/dice';
import { classifyHref, resolvePathTarget, resolveWikiTarget } from './links';

/**
 * Things the live editor draws instead of text: pictures and tables. They are plain DOM (never HTML from the file),
 * built from the same parsed data as the rendered text. See docs/ui/Text View.md#Live editing
 */

/** What the widgets need to know about the campaign. */
export interface WidgetContext {
  files: string[];
  path: string;
}

/** Picture file names the editor and the rendered text show as pictures. */
export const isPicture = (path: string) => /\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i.test(path);

/** The picture of the campaign a `![alt](src)` / `![[src]]` means, or null (not found, not a picture, a web address). */
export function pictureOf(src: string, wiki: boolean, ctx: WidgetContext): string | null {
  const name = src.trim();
  let found: string | null = null;
  if (wiki) found = resolveWikiTarget(name, ctx.files, ctx.path);
  else {
    const kind = classifyHref(name);
    if (kind.kind === 'file') found = resolvePathTarget(kind.path, ctx.files, ctx.path);
  }
  return found && isPicture(found) ? found : null;
}

/** `![[Doc]]`, `![[Doc#Heading]]`, `![[Tables#Table]]`: a small panel with the other file (see `embeds.ts`). */
export class EmbedWidget extends WidgetType {
  private unmount: (() => void) | null = null;
  constructor(
    readonly target: EmbedTarget,
    readonly open: (target: EmbedTarget, newTab: boolean) => void,
  ) {
    super();
  }
  eq(other: EmbedWidget) {
    return other.target.file === this.target.file && other.target.heading === this.target.heading;
  }
  toDOM(view: EditorView) {
    const host = document.createElement('div');
    this.unmount = mountEmbed(host, this.target, this.open);
    // A press on the tile outside its buttons and links puts the cursor at the embed, so it shows its markdown.
    host.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || (e.target as Element).closest('a, button, input, select, textarea, [data-link-kind]'))
        return;
      e.preventDefault();
      view.dispatch({ selection: { anchor: view.posAtDOM(host) }, scrollIntoView: true });
      view.focus();
    });
    // The tile changes the height of the line once it is loaded.
    new MutationObserver(() => view.requestMeasure()).observe(host, { childList: true, subtree: true });
    return host;
  }
  destroy() {
    this.unmount?.();
    this.unmount = null;
  }
  ignoreEvent() {
    return true;
  }
}

/** `` `dice: 1d20+5 | Label` `` on a line the cursor is not on: the roll button instead of the code. */
export class RollWidget extends WidgetType {
  private unmount: (() => void) | null = null;
  constructor(
    readonly dice: DiceRoll,
    readonly notation: string,
    readonly label: string,
  ) {
    super();
  }
  eq(other: RollWidget) {
    return other.notation === this.notation && other.label === this.label;
  }
  toDOM() {
    const host = document.createElement('span');
    host.className = 'cm-md-roll-widget';
    this.unmount = mountRoll(host, { dice: this.dice, notation: this.notation, label: this.label });
    return host;
  }
  destroy() {
    this.unmount?.();
    this.unmount = null;
  }
  ignoreEvent() {
    return true;
  }
}

/** A picture of the campaign folder, loaded when the widget is shown. */
export class PictureWidget extends WidgetType {
  private url: string | null = null;
  constructor(
    readonly path: string,
    readonly alt: string,
  ) {
    super();
  }
  eq(other: PictureWidget) {
    return other.path === this.path && other.alt === this.alt;
  }
  toDOM(view: EditorView) {
    const img = document.createElement('img');
    img.className = 'cm-md-picture';
    img.alt = this.alt;
    img.draggable = false;
    // The editor places the cursor next to the picture (default event handling); no native image drag.
    img.addEventListener('dragstart', (e) => e.preventDefault());
    const fs = useCampaign.getState().fs;
    fs?.readBlob(this.path).then(
      (blob) => {
        if (typeof URL.createObjectURL !== 'function') return;
        this.url = URL.createObjectURL(blob);
        img.src = this.url;
        // The picture changes the height of the line.
        img.onload = () => view.requestMeasure();
      },
      () => undefined,
    );
    return img;
  }
  /** A click on the picture is handled by the editor, which puts the cursor beside it. */
  ignoreEvent() {
    return false;
  }
  destroy() {
    if (this.url) URL.revokeObjectURL(this.url);
  }
}

function link(
  parent: HTMLElement,
  label: Inline[],
  attrs: { kind: 'wiki' | 'markdown'; target: string; heading: string },
  missing: boolean,
) {
  const a = document.createElement('span');
  a.className = `cm-md-link${missing ? ' cm-md-link--missing' : ''}`;
  a.dataset.linkKind = attrs.kind;
  a.dataset.linkTarget = attrs.target;
  a.dataset.linkHeading = attrs.heading;
  inline(a, label, { files: [], path: '' }, true);
  parent.append(a);
}

/** Inline markdown as DOM elements. */
function inline(parent: HTMLElement, nodes: Inline[], ctx: WidgetContext, plain = false): void {
  for (const node of nodes) {
    switch (node.type) {
      case 'text':
        parent.append(node.text);
        break;
      case 'code': {
        const el = document.createElement('code');
        el.className = 'cm-md-code';
        el.textContent = node.text;
        parent.append(el);
        break;
      }
      case 'bold':
      case 'italic':
      case 'strike':
      case 'mark': {
        const el = document.createElement({ bold: 'strong', italic: 'em', strike: 'del', mark: 'mark' }[node.type]);
        inline(el, node.children, ctx, plain);
        parent.append(el);
        break;
      }
      case 'break':
        parent.append(document.createElement('br'));
        break;
      case 'link': {
        const kind = classifyHref(node.href);
        const missing = kind.kind === 'file' && !resolvePathTarget(kind.path, ctx.files, ctx.path);
        link(parent, node.children, { kind: 'markdown', target: node.href, heading: '' }, missing);
        break;
      }
      case 'wikilink': {
        const missing = !!node.target && !resolveWikiTarget(node.target, ctx.files, ctx.path);
        const label = node.alias || [node.target, node.heading].filter(Boolean).join(' > ');
        link(
          parent,
          [{ type: 'text', text: label }],
          { kind: 'wiki', target: node.target, heading: node.heading },
          missing,
        );
        break;
      }
      case 'roll': {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'text__roll';
        button.textContent = node.label || node.notation;
        button.title = `Roll ${node.notation}`;
        button.addEventListener('click', () => useRoller.getState().openRoller(node.dice, node.label || undefined));
        parent.append(button);
        break;
      }
      case 'image':
        parent.append(node.alt);
        break;
      case 'embed':
        parent.append(node.target);
        break;
    }
  }
}

/** A table of the markdown, drawn as a real table; a click puts the cursor into its text to edit it. */
export class TableWidget extends WidgetType {
  constructor(
    readonly source: string,
    readonly from: number,
    readonly ctx: WidgetContext,
    readonly head: Inline[][],
    readonly align: ('left' | 'center' | 'right' | null)[],
    readonly rows: Inline[][][],
  ) {
    super();
  }
  eq(other: TableWidget) {
    return (
      other.source === this.source &&
      other.from === this.from &&
      other.ctx.path === this.ctx.path &&
      other.ctx.files === this.ctx.files
    );
  }
  toDOM(view: EditorView) {
    const wrap = document.createElement('div');
    wrap.className = 'cm-md-table-widget';
    const table = document.createElement('table');
    const row = (cells: Inline[][], tag: 'th' | 'td', parent: HTMLElement) => {
      const tr = document.createElement('tr');
      this.head.forEach((_, i) => {
        const cell = document.createElement(tag);
        const align = this.align[i];
        if (align) cell.style.textAlign = align;
        inline(cell, cells[i] ?? [], this.ctx);
        tr.append(cell);
      });
      parent.append(tr);
    };
    const thead = document.createElement('thead');
    row(this.head, 'th', thead);
    const tbody = document.createElement('tbody');
    for (const r of this.rows) row(r, 'td', tbody);
    table.append(thead, tbody);
    wrap.append(table);
    wrap.addEventListener('mousedown', (e) => {
      // Links follow (handled by the editor); anything else edits the table's text.
      if ((e.target as Element).closest('[data-link-kind], .text__roll')) return;
      e.preventDefault();
      view.dispatch({ selection: { anchor: this.from }, scrollIntoView: true });
      view.focus();
    });
    return wrap;
  }
  ignoreEvent(event: Event) {
    return !(
      event.type === 'mousedown' && (event.target as Element | null)?.closest?.('[data-link-kind], .text__roll')
    );
  }
}
