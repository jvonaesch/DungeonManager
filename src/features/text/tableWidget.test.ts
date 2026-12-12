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
