import { WidgetType, type EditorView } from '@codemirror/view';
import { useRoller } from '../dice/rollerStore';
import { useCampaign } from '../campaign/campaignStore';
import type { Inline } from './markdown';
import { openMenu, type MenuItem } from '../../app/menu/menuStore';
import {
  escapeCell,
  highlightCell,
  insertColumn,
  insertRow,
  parseTableSource,
  rawOffset,
  removeColumn,
  removeRow,
  serializeTable,
  setAlign,
  setCell,
  type TableData,
} from './tableEdit';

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

/** The text position under a point (`caretPositionFromPoint`, or the older `caretRangeFromPoint`). */
function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  const doc = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const pos = doc.caretPositionFromPoint?.(x, y);
  if (pos) return { node: pos.offsetNode, offset: pos.offset };
  const r = doc.caretRangeFromPoint?.(x, y);
  return r ? { node: r.startContainer, offset: r.startOffset } : null;
}

/** The cell of a table widget (header is row -1) as `data-row` and `data-col` mark it. */
function cellAt(root: ParentNode, row: number, col: number): HTMLElement | null {
  return root.querySelector<HTMLElement>(`[data-row="${row}"][data-col="${col}"]`);
}

/** Focuses a cell of the table that starts at `from` (the widget is redrawn at once after a change). */
export function focusTableCell(view: EditorView, from: number, row: number, col: number): void {
  cellAt(view.dom.querySelector(`.cm-md-table-widget[data-from="${from}"]`) ?? view.dom, row, col)?.focus();
}

/**
 * A table of the markdown, drawn as a real table. A click on a cell edits its markdown text in place (Tab, Enter and
 * Escape move and leave it); the context menu adds and removes rows and columns. A click beside the cells puts the
 * cursor into the table's markdown lines instead. See docs/ui/Text View.md#Tables
 */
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
  /** The drawn table, to see whether a cell is being edited. */
  private dom: HTMLElement | null = null;
  eq(other: TableWidget) {
    if (other.source !== this.source || other.from !== this.from) return false;
    // A cell being edited stays (a changed list of files would otherwise redraw the table under the cursor).
    if (this.dom?.querySelector('textarea') || other.dom?.querySelector('textarea')) return true;
    return other.ctx.path === this.ctx.path && other.ctx.files === this.ctx.files;
  }

  /** Replaces the table's lines with the changed table (or removes them); one undo step. */
  private apply(view: EditorView, change: (t: TableData) => TableData | null, focus?: { row: number; col: number }) {
    const data = parseTableSource(this.source);
    const to = this.from + this.source.length;
    if (!data || view.state.doc.sliceString(this.from, to) !== this.source) return;
    const next = change(data);
    if (next) {
      view.dispatch({ changes: { from: this.from, to, insert: serializeTable(next) } });
      if (focus) focusTableCell(view, this.from, focus.row, focus.col);
    } else {
      const end = view.state.doc.sliceString(to, to + 1) === '\n' ? to + 1 : to;
      view.dispatch({ changes: { from: this.from, to: end } });
    }
  }

  private menu(view: EditorView, row: number, col: number, x: number, y: number) {
    const cols = this.head.length;
    const align = (a: TableData['align'][number], label: string): MenuItem => ({
      label,
      onSelect: () => this.apply(view, (t) => setAlign(t, col, a), { row, col }),
    });
    const focus = (r: number, c: number) => ({ row: r, col: c });
    openMenu(
      { x, y },
      [
        {
          label: 'Insert row above',
          disabled: row < 0,
          onSelect: () => this.apply(view, (t) => insertRow(t, row), focus(row, col)),
        },
        {
          label: 'Insert row below',
          onSelect: () => this.apply(view, (t) => insertRow(t, row + 1), focus(row + 1, col)),
        },
        {
          label: 'Delete row',
          danger: true,
          disabled: row < 0,
          onSelect: () => this.apply(view, (t) => removeRow(t, row), focus(Math.max(0, row - 1), col)),
        },
        'separator',
        {
          label: 'Insert column left',
          onSelect: () => this.apply(view, (t) => insertColumn(t, col), focus(row, col)),
        },
        {
          label: 'Insert column right',
          onSelect: () => this.apply(view, (t) => insertColumn(t, col + 1), focus(row, col + 1)),
        },
        {
          label: 'Delete column',
          danger: true,
          disabled: cols <= 1,
          onSelect: () => this.apply(view, (t) => removeColumn(t, col), focus(row, Math.min(col, cols - 2))),
        },
        {
          label: 'Align column',
          submenu: [align(null, 'Default'), align('left', 'Left'), align('center', 'Center'), align('right', 'Right')],
        },
        'separator',
        { label: 'Delete table', danger: true, onSelect: () => this.apply(view, () => null) },
      ],
      'Table actions',
    );
  }

  toDOM(view: EditorView) {
    const wrap = document.createElement('div');
    wrap.className = 'cm-md-table-widget';
    wrap.dataset.from = String(this.from);
    this.dom = wrap;
    const raw = parseTableSource(this.source);
    const table = document.createElement('table');
    const row = (cells: Inline[][], tag: 'th' | 'td', parent: HTMLElement, y: number) => {
      const tr = document.createElement('tr');
      this.head.forEach((_, i) => {
        const cell = document.createElement(tag);
        const align = this.align[i];
        if (align) cell.style.textAlign = align;
        cell.dataset.row = String(y);
        cell.dataset.col = String(i);
        cell.tabIndex = 0;
        inline(cell, cells[i] ?? [], this.ctx);
        tr.append(cell);
      });
      parent.append(tr);
    };
    const thead = document.createElement('thead');
    row(this.head, 'th', thead, -1);
    const tbody = document.createElement('tbody');
    this.rows.forEach((r, y) => row(r, 'td', tbody, y));
    table.append(thead, tbody);
    const scroll = document.createElement('div');
    scroll.className = 'cm-md-table-scroll';
    scroll.append(table);
    const plus = (className: string, label: string) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `cm-md-table-add ${className}`;
      b.title = label;
      b.setAttribute('aria-label', label);
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      for (const [k, v] of Object.entries({
        width: '14',
        height: '14',
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '2.25',
        'stroke-linecap': 'round',
        'aria-hidden': 'true',
      }))
        svg.setAttribute(k, v);
      // The `plus` of the icon set (src/icons/icons.tsx).
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M12 5.5v13M5.5 12h13');
      svg.append(path);
      b.append(svg);
      return b;
    };
    const addRow = plus('cm-md-table-add-row', 'Add row');
    const addCol = plus('cm-md-table-add-col', 'Add column');
    addRow.addEventListener('click', () => {
      this.apply(view, (t) => insertRow(t, t.rows.length), { row: this.rows.length, col: 0 });
    });
    addCol.addEventListener('click', () => {
      this.apply(view, (t) => insertColumn(t, t.head.length), { row: -1, col: this.head.length });
    });
    wrap.append(scroll, addCol, addRow);

    const cellOf = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>('th, td') : null);
    const posOf = (cell: HTMLElement) => ({ row: Number(cell.dataset.row), col: Number(cell.dataset.col) });
    const rawOf = (row: number, col: number) => (row < 0 ? raw?.head[col] : raw?.rows[row]?.[col]) ?? '';

    /** Swaps the cell's drawing for a text field with its markdown. */
    const edit = (cell: HTMLElement, selectAll = false, caret: number | null = null) => {
      if (!raw || cell.querySelector('textarea')) return;
      const { row: y, col: x } = posOf(cell);
      const before = rawOf(y, x);
      const input = document.createElement('textarea');
      input.rows = 1;
      input.className = 'cm-md-table-input';
      input.value = before;
      input.setAttribute('aria-label', y < 0 ? `Header ${x + 1}` : `Row ${y + 1}, column ${x + 1}`);
      // The markdown is drawn in a layer under the (transparent) text, so bold, links, code … stay visible
      // while editing. Styles never change a letter's width, so the caret stays where the text is.
      const field = document.createElement('div');
      field.className = 'cm-md-table-field';
      const mirror = document.createElement('div');
      mirror.className = 'cm-md-table-mirror';
      mirror.setAttribute('aria-hidden', 'true');
      const paint = () => {
        mirror.replaceChildren(
          ...highlightCell(input.value).map((seg) => {
            const el = document.createElement('span');
            el.className = `cm-md-edit-${seg.kind}`;
            el.textContent = seg.text;
            return el;
          }),
        );
      };
      field.append(mirror, input);
      cell.replaceChildren(field);
      paint();
      // Long text wraps onto several lines like the drawn cell; a pasted line break becomes a space.
      input.addEventListener('input', () => {
        if (/[\r\n]/.test(input.value)) input.value = input.value.replace(/\s*[\r\n]+\s*/g, ' ');
        paint();
      });
      let done = false;
      /** Writes the text back (when changed) and optionally moves on to another cell or adds a row. */
      const finish = (move?: { row: number; col: number }, addRow = false) => {
        if (done) return;
        done = true;
        const text = escapeCell(input.value);
        if (text === before && !addRow) {
          // Nothing changed: draw the cell again and go on without touching the document.
          cell.replaceChildren();
          inline(cell, (y < 0 ? this.head[x] : this.rows[y]?.[x]) ?? [], this.ctx);
          if (move) cellAt(wrap, move.row, move.col)?.focus();
          return;
        }
        this.apply(
          view,
          (t) => {
            const set = setCell(t, y, x, text);
            return addRow ? insertRow(set, set.rows.length) : set;
          },
          move,
        );
      };
      input.addEventListener('keydown', (e) => {
        const cols = this.head.length;
        const lastRow = this.rows.length - 1;
        if (e.key === 'Tab') {
          e.preventDefault();
          let nx = x + (e.shiftKey ? -1 : 1);
          let ny = y;
          if (nx < 0) [nx, ny] = [cols - 1, y - 1];
          else if (nx >= cols) [nx, ny] = [0, y + 1];
          if (ny < -1) return finish();
          if (ny > lastRow) return finish({ row: lastRow + 1, col: 0 }, true);
          finish({ row: ny, col: nx });
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (y >= lastRow) finish({ row: y + 1, col: x }, true);
          else finish({ row: y + 1, col: x });
        } else if (e.key === 'Escape') {
          e.preventDefault();
          input.value = before;
          finish();
          view.focus();
        }
        e.stopPropagation();
      });
      // Not at once: a blur caused by an editor update (the cell is redrawn) must not start another update.
      input.addEventListener('blur', () => queueMicrotask(() => finish()));
      input.focus();
      if (selectAll) input.select();
      else {
        const at = Math.min(caret ?? input.value.length, input.value.length);
        input.setSelectionRange(at, at);
      }
    };

    wrap.addEventListener('focusin', (e) => {
      const cell = cellOf(e.target);
      if (cell && e.target === cell) edit(cell, true);
    });
    wrap.addEventListener('mousedown', (e) => {
      // Roll buttons and the plus buttons work as everywhere; a link follows with Ctrl or Cmd (a plain click edits).
      const target = e.target as Element;
      if (
        target.closest('.text__roll, .cm-md-table-add') ||
        (target.closest('[data-link-kind]') && (e.ctrlKey || e.metaKey))
      )
        return;
      if (e.button !== 0) return;
      const cell = cellOf(e.target);
      const field = cell?.querySelector('textarea');
      // A click in the text field being edited is the field's own (caret, selection).
      if (field && e.target === field) return;
      e.preventDefault();
      if (field) {
        // A click on the cell's padding: the caret goes to the nearest end of the text.
        field.focus();
        const at = e.clientX < field.getBoundingClientRect().left ? 0 : field.value.length;
        field.setSelectionRange(at, at);
        return;
      }
      if (cell) {
        // The caret goes where the click was in the drawn text.
        const shown = cell.textContent ?? '';
        const hit = caretAt(e.clientX, e.clientY);
        let caret: number | null = null;
        if (hit && cell.contains(hit.node)) {
          const range = document.createRange();
          range.selectNodeContents(cell);
          range.setEnd(hit.node, hit.offset);
          caret = rawOffset(rawOf(posOf(cell).row, posOf(cell).col), shown, range.toString().length);
        }
        edit(cell, false, caret);
      } else {
        // Beside the cells: show the markdown lines.
        view.dispatch({ selection: { anchor: this.from }, scrollIntoView: true });
        view.focus();
      }
    });
    wrap.addEventListener('contextmenu', (e) => {
      const cell = cellOf(e.target);
      if (!cell || !raw) return;
      e.preventDefault();
      e.stopPropagation();
      const { row: y, col: x } = posOf(cell);
      this.menu(view, y, x, e.clientX, e.clientY);
    });
    return wrap;
  }
  ignoreEvent(event: Event) {
    // Roll buttons and Ctrl/Cmd-clicked links are handled by the editor; everything else is the table's own.
    if (event.type !== 'mousedown') return true;
    const target = event.target as Element | null;
    const mouse = event as MouseEvent;
    return !(
      target?.closest?.('.text__roll') ||
      (target?.closest?.('[data-link-kind]') && (mouse.ctrlKey || mouse.metaKey))
    );
  }
}
