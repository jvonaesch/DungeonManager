import { defineLanguageFacet, Language } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { GFM, parser } from '@lezer/markdown';
import { afterEach, describe, expect, it } from 'vitest';
import { useConfirmStore } from '../../app/dialogs/confirmStore';
import { useMenuStore } from '../../app/menu/menuStore';
import { tableExtensions } from './tableField';

const language = new Language(defineLanguageFacet(), parser.configure(GFM), [], 'markdown');
let view: EditorView | null = null;

function open(doc: string) {
  view = new EditorView({
    parent: document.body,
    state: EditorState.create({ doc, selection: { anchor: 0 }, extensions: [language, tableExtensions] }),
  });
  return view;
}

afterEach(() => {
  view?.destroy();
  view = null;
  useMenuStore.setState({ open: null });
});

const TEXT = 'Intro\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n';

describe('table widget', () => {
  it('draws the table with a cell per column and row', () => {
    const v = open(TEXT);
    expect(v.dom.querySelectorAll('.cm-md-table-widget th')).toHaveLength(2);
    expect(v.dom.querySelectorAll('.cm-md-table-widget td')).toHaveLength(2);
  });

  /** The small editor of the cell being edited. */
  const cellEditor = (cell: HTMLElement) => EditorView.findFromDOM(cell.querySelector<HTMLElement>('.cm-editor')!)!;
  const press = (sub: EditorView, key: string) =>
    sub.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

  it('edits a cell in place and writes the markdown back', () => {
    const v = open(TEXT);
    const cell = v.dom.querySelector<HTMLElement>('td[data-row="0"][data-col="1"]')!;
    cell.focus();
    const sub = cellEditor(cell);
    expect(sub.state.doc.toString()).toBe('2');
    sub.dispatch({ changes: { from: 0, to: 1, insert: 'x | **y**' } });
    press(sub, 'Enter');
    expect(v.state.doc.toString()).toBe('Intro\n\n| A | B |\n| --- | --- |\n| 1 | x \\| **y** |\n|  |  |\n');
  });

  it('is a live editor: the cell keeps one line and styles its markdown', () => {
    const v = open(TEXT);
    const cell = v.dom.querySelector<HTMLElement>('td[data-row="0"][data-col="0"]')!;
    cell.focus();
    const sub = cellEditor(cell);
    sub.dispatch({ changes: { from: 0, to: 1, insert: '**bold**' } });
    expect(sub.dom.querySelector('.cm-md-strong, strong, [class*="bold"]')).not.toBeNull();
    sub.dispatch({ changes: { from: 0, insert: 'a\nb' } });
    expect(sub.state.doc.lines).toBe(1);
  });

  it('leaves the document alone when a cell is not changed', () => {
    const v = open(TEXT);
    const cell = v.dom.querySelector<HTMLElement>('th[data-col="0"]')!;
    cell.focus();
    press(cellEditor(cell), 'Escape');
    expect(v.state.doc.toString()).toBe(TEXT);
    expect(cell.querySelector('.cm-editor')).toBeNull();
    expect(cell.textContent).toBe('A');
  });

  describe('several cells', () => {
    const BIG = 'Intro\n\n| A | B | C |\n| --- | --- | --- |\n| 1 | 2 | 3 |\n| 4 | 5 | 6 |\n';
    const drag = (v: EditorView, from: string, to: string) => {
      const a = v.dom.querySelector<HTMLElement>(from)!;
      const b = v.dom.querySelector<HTMLElement>(to)!;
      a.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
      b.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    };
    const selected = (v: EditorView) =>
      [...v.dom.querySelectorAll<HTMLElement>('.is-selected')].map((c) => c.textContent);
    const clip = (type: string, data = '') => {
      const store: Record<string, string> = { 'text/plain': data };
      const event = new Event(type, { bubbles: true, cancelable: true }) as Event & { clipboardData: unknown };
      event.clipboardData = {
        getData: (t: string) => store[t] ?? '',
        setData: (t: string, v: string) => (store[t] = v),
      };
      return { event, store };
    };

    it('selects the cells between a drag and clears them with Delete', () => {
      const v = open(BIG);
      drag(v, 'td[data-row="0"][data-col="0"]', 'td[data-row="1"][data-col="1"]');
      expect(selected(v)).toEqual(['1', '2', '4', '5']);
      expect(v.dom.querySelector('.cm-editor .cm-editor')).toBeNull();
      v.dom
        .querySelector('.cm-md-table-widget')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }));
      expect(v.state.doc.toString()).toBe('Intro\n\n| A | B | C |\n| --- | --- | --- |\n|  |  | 3 |\n|  |  | 6 |\n');
    });

    it('copies the selection as a sub-table and pastes one into other cells', () => {
      const v = open(BIG);
      drag(v, 'th[data-col="1"]', 'td[data-row="0"][data-col="2"]');
      const wrap = v.dom.querySelector('.cm-md-table-widget')!;
      const copy = clip('copy');
      wrap.dispatchEvent(copy.event);
      expect(copy.store['text/plain']).toBe('| B | C |\n| --- | --- |\n| 2 | 3 |');
      drag(v, 'td[data-row="1"][data-col="0"]', 'td[data-row="1"][data-col="1"]');
      const paste = clip('paste', copy.store['text/plain']);
      wrap.dispatchEvent(paste.event);
      expect(v.state.doc.toString()).toContain('| B | C | 6 |\n| 2 | 3 |  |');
    });

    it('dragging out of the cell being edited switches from text to cell selection', () => {
      const v = open(BIG);
      const cell = v.dom.querySelector<HTMLElement>('td[data-row="0"][data-col="0"]')!;
      cell.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
      document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      const editor = cell.querySelector<HTMLElement>('.cm-editor')!;
      expect(editor).not.toBeNull();
      editor.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
      v.dom
        .querySelector<HTMLElement>('td[data-row="1"][data-col="1"]')!
        .dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      expect(selected(v)).toEqual(['1', '2', '4', '5']);
      expect(v.dom.querySelector('.cm-md-table-widget .cm-editor')).toBeNull();
    });

    it('a click without dragging still edits the cell', () => {
      const v = open(BIG);
      const cell = v.dom.querySelector<HTMLElement>('td[data-row="0"][data-col="0"]')!;
      cell.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
      document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      expect(cell.querySelector('.cm-editor')).not.toBeNull();
      expect(selected(v)).toEqual([]);
    });
  });

  it('adds a row and a column with the plus buttons', () => {
    const v = open(TEXT);
    v.dom.querySelector<HTMLElement>('.cm-md-table-add-row')!.click();
    expect(v.state.doc.toString()).toBe('Intro\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n|  |  |\n');
    v.dom.querySelector<HTMLElement>('.cm-md-table-add-col')!.click();
    expect(v.state.doc.toString()).toContain('| A | B | Column 3 |');
  });

  it('opens the row and column menu on a right click', () => {
    const v = open(TEXT);
    v.dom
      .querySelector('td')!
      .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }));
    const labels = useMenuStore.getState().open?.items.map((i) => (i === 'separator' ? '-' : i.label));
    expect(labels).toEqual(['Insert…', 'Delete…', 'Align column', '-', 'Delete table']);
    const items = useMenuStore.getState().open!.items;
    const group = (name: string) => {
      const g = items.find((i) => i !== 'separator' && i.label === name);
      return g && g !== 'separator' && 'submenu' in g ? g.submenu : [];
    };
    const named = (list: typeof items) => list.map((i) => (i === 'separator' ? '-' : i.label));
    expect(named(group('Insert…'))).toEqual(['Row above', 'Row below', 'Column left', 'Column right']);
    expect(named(group('Delete…'))).toEqual(['Row', 'Column']);
    // Every entry has an icon.
    for (const e of [...items, ...group('Insert…'), ...group('Delete…'), ...group('Align column')])
      if (e !== 'separator') expect(e.icon).toBeTruthy();
  });

  it('asks before deleting the whole table', async () => {
    const v = open(TEXT);
    v.dom
      .querySelector('td')!
      .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }));
    const del = useMenuStore.getState().open!.items.find((i) => i !== 'separator' && i.label === 'Delete table');
    (del as { onSelect: () => void }).onSelect();
    expect(v.state.doc.toString()).toBe(TEXT);
    const request = useConfirmStore.getState().request!;
    expect(request.title).toBe('Delete table?');
    request.resolve(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(v.state.doc.toString()).toBe('Intro\n\n');
  });
});
