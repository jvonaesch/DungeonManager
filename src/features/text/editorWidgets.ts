import type { TabOpen } from '../workspace/workspaceStore';
import { spendText } from '../uses/useCode';
import { previewAttributes } from './linkPreview';
import { EditorView, WidgetType } from '@codemirror/view';
import { redo, redoDepth, undo, undoDepth } from '@codemirror/commands';
import { useRoller } from '../dice/rollerStore';
import { useCampaign } from '../campaign/campaignStore';
import type { Inline } from './markdown';
import { openMenu, type MenuItem } from '../../app/menu/menuStore';
import { confirm } from '../../app/dialogs/confirmStore';
import type { IconName } from '../../icons/icons';
import { createCellEditor } from './cellEditor';
import type { LinkActions } from './linkActions';
import {
  escapeCell,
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
  cellsAsTabs,
  clearCells,
  deleteCells,
  deleteKind,
  parseGrid,
  pasteGrid,
  rectBetween,
  subTable,
  type CellRect,
} from './tableEdit';

import type { EmbedTarget } from './embeds';
import { mountEmbed, mountRoll } from './mountEmbed';
import type { DiceRoll } from '../dice/dice';
import { isLibraryTarget, libraryLinkLabel, resolveLibraryTarget } from '../library/libraryRef';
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
    readonly open: (target: EmbedTarget, newTab: TabOpen) => void,
  ) {
    super();
  }
  eq(other: EmbedWidget) {
    return (
      other.target.file === this.target.file &&
      other.target.heading === this.target.heading &&
      other.target.library?.scope === this.target.library?.scope &&
      other.target.library?.kind === this.target.library?.kind
    );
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

/** A spending code (`` `bonus action` ``) away from the cursor: bold text. */
export class UseWidget extends WidgetType {
  constructor(readonly text: string) {
    super();
  }
  eq(other: UseWidget) {
    return other.text === this.text;
  }
  toDOM() {
    const el = document.createElement('strong');
    el.className = 'cm-md-use';
    el.textContent = this.text;
    return el;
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
  preview: Record<string, string> = {},
) {
  const a = document.createElement('span');
  for (const [name, value] of Object.entries(preview)) a.setAttribute(name, value);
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
        const missing =
          (kind.kind === 'file' && !resolvePathTarget(kind.path, ctx.files, ctx.path)) ||
          (kind.kind === 'library' && !resolveLibraryTarget(kind.target));
        const preview =
          kind.kind === 'file'
            ? previewAttributes({ file: resolvePathTarget(kind.path, ctx.files, ctx.path), heading: kind.heading })
            : kind.kind === 'library'
              ? previewAttributes({ library: kind.target })
              : {};
        link(parent, node.children, { kind: 'markdown', target: node.href, heading: '' }, missing, preview);
        break;
      }
      case 'wikilink': {
        const missing =
          !!node.target &&
          (isLibraryTarget(node.target)
            ? !resolveLibraryTarget(node.target)
            : !resolveWikiTarget(node.target, ctx.files, ctx.path));
        const label =
          node.alias ||
          (isLibraryTarget(node.target)
            ? libraryLinkLabel(node.target)
            : [node.target, node.heading].filter(Boolean).join(' > '));
        link(
          parent,
          [{ type: 'text', text: label }],
          { kind: 'wiki', target: node.target, heading: node.heading },
          missing,
          isLibraryTarget(node.target)
            ? previewAttributes({ library: node.target })
            : node.target
              ? previewAttributes({
                  file: resolveWikiTarget(node.target, ctx.files, ctx.path),
                  heading: node.heading,
                })
              : previewAttributes({ file: ctx.path || null, heading: node.heading }),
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
      case 'use': {
        const strong = document.createElement('strong');
        strong.className = 'cm-md-use';
        strong.textContent = spendText(node.use);
        parent.append(strong);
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
    readonly ctx: LinkActions,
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
    if (this.dom?.querySelector('.cm-editor') || other.dom?.querySelector('.cm-editor')) return true;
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
    const align = (a: TableData['align'][number], label: string, icon: IconName): MenuItem => ({
      label,
      icon,
      onSelect: () => this.apply(view, (t) => setAlign(t, col, a), { row, col }),
    });
    const focus = (r: number, c: number) => ({ row: r, col: c });
    openMenu(
      { x, y },
      [
        {
          label: 'Insert…',
          icon: 'plus',
          submenu: [
            {
              label: 'Row above',
              icon: 'row-add-before',
              disabled: row < 0,
              onSelect: () => this.apply(view, (t) => insertRow(t, row), focus(row, col)),
            },
            {
              label: 'Row below',
              icon: 'row-add-after',
              onSelect: () => this.apply(view, (t) => insertRow(t, row + 1), focus(row + 1, col)),
            },
            {
              label: 'Column left',
              icon: 'column-add-before',
              onSelect: () => this.apply(view, (t) => insertColumn(t, col), focus(row, col)),
            },
            {
              label: 'Column right',
              icon: 'column-add-after',
              onSelect: () => this.apply(view, (t) => insertColumn(t, col + 1), focus(row, col + 1)),
            },
          ],
        },
        {
          label: 'Delete…',
          icon: 'close',
          danger: true,
          submenu: [
            {
              label: 'Row',
              icon: 'row-remove',
              danger: true,
              disabled: row < 0,
              onSelect: () => this.apply(view, (t) => removeRow(t, row), focus(Math.max(0, row - 1), col)),
            },
            {
              label: 'Column',
              icon: 'column-remove',
              danger: true,
              disabled: cols <= 1,
              onSelect: () => this.apply(view, (t) => removeColumn(t, col), focus(row, Math.min(col, cols - 2))),
            },
          ],
        },
        {
          label: 'Align column',
          icon: 'align-left',
          submenu: [
            align(null, 'Default', 'align-default'),
            align('left', 'Left', 'align-left'),
            align('center', 'Center', 'align-center'),
            align('right', 'Right', 'align-right'),
          ],
        },
        'separator',
        {
          label: 'Delete table',
          icon: 'trash',
          danger: true,
          onSelect: () => {
            void confirm({
              title: 'Delete table?',
              message: 'The table and all its cells are removed from the text. You can undo this with Ctrl+Z.',
              confirmLabel: 'Delete table',
              danger: true,
            }).then((ok) => {
              if (ok) this.apply(view, () => null);
            });
          },
        },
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

    // Several cells: dragging across cells or Shift+click selects a rectangle; Delete clears it, copy / cut / paste
    // work with it (a markdown sub-table, or tab separated text for spreadsheets). Escape or a click ends it.
    wrap.tabIndex = -1;
    let sel: CellRect | null = null;
    let anchor: { row: number; col: number } | null = null;
    const paint = () =>
      wrap.querySelectorAll<HTMLElement>('th, td').forEach((c) => {
        const r = Number(c.dataset.row);
        const k = Number(c.dataset.col);
        c.classList.toggle('is-selected', !!sel && r >= sel.r0 && r <= sel.r1 && k >= sel.c0 && k <= sel.c1);
      });
    /** Ends the edit of the cell that is open, writing its text back. */
    let finishOpen: (() => void) | null = null;
    const select = (rect: CellRect | null) => {
      sel = rect;
      paint();
      if (!rect) return;
      // A cell being edited is finished (its text is written back), the table takes the keyboard.
      finishOpen?.();
      wrap.focus({ preventScroll: true });
    };
    /** While the button stays down, the selection follows the pointer from `from`. */
    const follow = (from: { row: number; col: number }) => {
      const move = (m: MouseEvent) => {
        const over = cellOf(m.target);
        if (over && wrap.contains(over)) select(rectBetween(from, posOf(over)));
      };
      const up = () => {
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
      };
      document.addEventListener('mousemove', move);
      document.addEventListener('mouseup', up);
    };
    const cellOf = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>('th, td') : null);
    const posOf = (cell: HTMLElement) => ({ row: Number(cell.dataset.row), col: Number(cell.dataset.col) });
    const rawOf = (row: number, col: number) => (row < 0 ? raw?.head[col] : raw?.rows[row]?.[col]) ?? '';

    /** Swaps the cell's drawing for a small live editor of its markdown (the same extensions as the text). */
    const edit = (cell: HTMLElement, selectAll = false, caret: number | null = null) => {
      if (!raw || cell.querySelector('.cm-editor')) return;
      const { row: y, col: x } = posOf(cell);
      const before = rawOf(y, x);
      let done = false;
      /** Writes the text back (when changed) and optionally moves on to another cell or adds a row. */
      const finish = (move?: { row: number; col: number }, addRow = false) => {
        if (done) return;
        done = true;
        if (finishOpen === finishHere) finishOpen = null;
        const text = escapeCell(sub.state.doc.toString());
        sub.destroy();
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
      const finishHere = () => finish();
      finishOpen = finishHere;
      const cols = this.head.length;
      const lastRow = this.rows.length - 1;
      const go = (dx: number): boolean => {
        let nx = x + dx;
        let ny = y;
        if (nx < 0) [nx, ny] = [cols - 1, y - 1];
        else if (nx >= cols) [nx, ny] = [0, y + 1];
        if (ny < -1) finish();
        else if (ny > lastRow) finish({ row: lastRow + 1, col: 0 }, true);
        else finish({ row: ny, col: nx });
        return true;
      };
      const sub = createCellEditor({
        parent: cell,
        doc: before,
        actions: () => this.ctx,
        mainText: () => view.state.doc.toString(),
        keys: [
          { key: 'Tab', run: () => go(1), shift: () => go(-1) },
          // The cell's own history first; when it has nothing left, undo/redo belong to the note.
          {
            key: 'Mod-z',
            run: () => {
              if (undoDepth(sub.state) > 0) return false;
              finish();
              return undo(view);
            },
            shift: () => {
              if (redoDepth(sub.state) > 0) return false;
              finish();
              return redo(view);
            },
          },
          {
            key: 'Mod-y',
            run: () => {
              if (redoDepth(sub.state) > 0) return false;
              finish();
              return redo(view);
            },
          },
          {
            key: 'Enter',
            run: () => {
              if (y >= lastRow) finish({ row: y + 1, col: x }, true);
              else finish({ row: y + 1, col: x });
              return true;
            },
          },
          {
            key: 'Escape',
            run: () => {
              sub.dispatch({ changes: { from: 0, to: sub.state.doc.length, insert: before } });
              finish();
              view.focus();
              return true;
            },
          },
        ],
        // Not at once: a blur caused by an editor update (the cell is redrawn) must not start another update.
        onBlur: () => queueMicrotask(() => finish()),
      });
      cell.replaceChildren(sub.dom);
      sub.focus();
      if (selectAll) sub.dispatch({ selection: { anchor: 0, head: sub.state.doc.length } });
      else {
        const at = Math.min(caret ?? sub.state.doc.length, sub.state.doc.length);
        sub.dispatch({ selection: { anchor: at } });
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
      const editor = cell?.querySelector<HTMLElement>('.cm-editor');
      // A click in the cell's editor is the editor's own (caret, selection, links); dragging out of the cell
      // turns the text selection into a selection of cells.
      if (editor && editor.contains(target)) {
        if (cell) {
          const from = posOf(cell);
          const move = (m: MouseEvent) => {
            const over = cellOf(m.target);
            if (!over || over === cell || !wrap.contains(over)) return;
            document.removeEventListener('mousemove', move);
            document.removeEventListener('mouseup', up);
            anchor = from;
            window.getSelection()?.removeAllRanges();
            select(rectBetween(from, posOf(over)));
            follow(from);
          };
          const up = () => {
            document.removeEventListener('mousemove', move);
            document.removeEventListener('mouseup', up);
          };
          document.addEventListener('mousemove', move);
          document.addEventListener('mouseup', up);
        }
        return;
      }
      e.preventDefault();
      const sub = editor ? EditorView.findFromDOM(editor) : null;
      if (sub) {
        // A click on the cell's padding: the caret goes to the nearest end of the text.
        sub.focus();
        sub.dispatch({
          selection: { anchor: e.clientX < editor!.getBoundingClientRect().left ? 0 : sub.state.doc.length },
        });
        return;
      }
      if (cell) {
        const pos = posOf(cell);
        if (e.shiftKey && anchor && (anchor.row !== pos.row || anchor.col !== pos.col)) {
          select(rectBetween(anchor, pos));
          return;
        }
        if (sel) select(null);
        anchor = pos;
        // A click edits the cell (on release); dragging over other cells selects them instead.
        const { clientX, clientY } = e;
        let dragged = false;
        const move = (m: MouseEvent) => {
          const over = cellOf(m.target);
          if (!over || !wrap.contains(over) || (over === cell && !dragged)) return;
          dragged = true;
          select(rectBetween(pos, posOf(over)));
        };
        const up = () => {
          document.removeEventListener('mousemove', move);
          document.removeEventListener('mouseup', up);
          if (dragged || !cell.isConnected) return;
          // The caret goes where the click was in the drawn text.
          const shown = cell.textContent ?? '';
          const hit = caretAt(clientX, clientY);
          let caret: number | null = null;
          if (hit && cell.contains(hit.node)) {
            const range = document.createRange();
            range.selectNodeContents(cell);
            range.setEnd(hit.node, hit.offset);
            caret = rawOffset(rawOf(pos.row, pos.col), shown, range.toString().length);
          }
          edit(cell, false, caret);
        };
        document.addEventListener('mousemove', move);
        document.addEventListener('mouseup', up);
      } else {
        // Beside the cells: show the markdown lines.
        view.dispatch({ selection: { anchor: this.from }, scrollIntoView: true });
        view.focus();
      }
    });
    wrap.addEventListener('keydown', (e) => {
      // Focus on the table itself (not in a cell): undo and redo are the note's.
      if (e.target === wrap && (e.ctrlKey || e.metaKey) && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'z' || k === 'y') {
          e.preventDefault();
          if (k === 'y' || e.shiftKey) redo(view);
          else undo(view);
          return;
        }
      }
      if (!sel || e.target !== wrap) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        select(null);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        const rect = sel;
        select(null);
        // Whole rows, columns or the whole table are removed; other selections are emptied.
        this.apply(view, (t) => deleteCells(t, rect));
      }
    });
    const clipboardOf = (e: ClipboardEvent) => {
      if (!sel || !raw || e.target !== wrap) return null;
      e.preventDefault();
      e.clipboardData?.setData('text/plain', subTable(raw, sel));
      e.clipboardData?.setData('text/tab-separated-values', cellsAsTabs(raw, sel));
      return sel;
    };
    wrap.addEventListener('copy', (e) => void clipboardOf(e));
    wrap.addEventListener('cut', (e) => {
      const rect = clipboardOf(e);
      if (rect) this.apply(view, (t) => clearCells(t, rect));
    });
    wrap.addEventListener('paste', (e) => {
      if (!sel || e.target !== wrap) return;
      const grid = parseGrid(e.clipboardData?.getData('text/plain') ?? '');
      if (!grid) return;
      e.preventDefault();
      const { r0, c0 } = sel;
      this.apply(view, (t) => pasteGrid(t, r0, c0, grid));
    });
    wrap.addEventListener('contextmenu', (e) => {
      const cell = cellOf(e.target);
      if (!cell || !raw) return;
      e.preventDefault();
      e.stopPropagation();
      const { row: y, col: x } = posOf(cell);
      const rect = sel;
      if (rect && y >= rect.r0 && y <= rect.r1 && x >= rect.c0 && x <= rect.c1) {
        const n = (rect.r1 - rect.r0 + 1) * (rect.c1 - rect.c0 + 1);
        openMenu(
          { x: e.clientX, y: e.clientY },
          [
            {
              label: `Copy ${n} cells`,
              icon: 'copy',
              onSelect: () => void navigator.clipboard?.writeText(subTable(raw, rect)),
            },
            ...(raw && deleteKind(raw, rect) !== 'cells'
              ? [
                  {
                    label: { table: 'Delete table', rows: 'Delete rows', columns: 'Delete columns', cells: '' }[
                      deleteKind(raw, rect)
                    ],
                    icon: 'trash' as const,
                    danger: true,
                    onSelect: () => this.apply(view, (t) => deleteCells(t, rect)),
                  },
                ]
              : []),
            {
              label: `Clear ${n} cells`,
              icon: 'close',
              danger: true,
              onSelect: () => this.apply(view, (t) => clearCells(t, rect)),
            },
          ],
          'Selected cells',
        );
        return;
      }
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
