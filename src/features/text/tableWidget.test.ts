import { defineLanguageFacet, Language } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { GFM, parser } from '@lezer/markdown';
import { afterEach, describe, expect, it } from 'vitest';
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

  it('edits a cell in place and writes the markdown back', () => {
    const v = open(TEXT);
    const cell = v.dom.querySelector<HTMLElement>('td[data-row="0"][data-col="1"]')!;
    cell.focus();
    const input = cell.querySelector('textarea')!;
    expect(input.value).toBe('2');
    input.value = 'x | y';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(v.state.doc.toString()).toBe('Intro\n\n| A | B |\n| --- | --- |\n| 1 | x \\| y |\n|  |  |\n');
  });

  it('lets a click in the field being edited place the caret', () => {
    const v = open(TEXT);
    const cell = v.dom.querySelector<HTMLElement>('td[data-row="0"][data-col="0"]')!;
    cell.focus();
    const field = cell.querySelector('textarea')!;
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 });
    field.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(false);
  });

  it('leaves the document alone when a cell is not changed', () => {
    const v = open(TEXT);
    const cell = v.dom.querySelector<HTMLElement>('th[data-col="0"]')!;
    cell.focus();
    cell.querySelector('textarea')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(v.state.doc.toString()).toBe(TEXT);
    expect(cell.querySelector('textarea')).toBeNull();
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
    expect(labels).toEqual([
      'Insert row above',
      'Insert row below',
      'Delete row',
      '-',
      'Insert column left',
      'Insert column right',
      'Delete column',
      'Align column',
      '-',
      'Delete table',
    ]);
  });
});
