import { afterEach, describe, expect, it, vi } from 'vitest';
import { useWorkspace } from '../workspace/workspaceStore';
import { useDocuments } from '../documents/documentStore';
import { canPrintDocument, printDocument } from './print';

function setActive(path: string, type: 'statSheet' | 'initiative' | null, element: HTMLElement, text = '') {
  useDocuments.setState({
    docs: {
      [path]: { text, parsed: type ? { status: 'valid', type } : { status: 'invalid', type: null, errors: [] } },
    } as unknown as ReturnType<typeof useDocuments.getState>['docs'],
  });
  useWorkspace.setState({
    api: { activePanel: { params: { path }, view: { content: { element } } } } as never,
  });
}

afterEach(() => {
  useWorkspace.setState({ api: null });
  useDocuments.setState({ docs: {} });
  document.getElementById('print-root')?.remove();
  delete document.body.dataset.printing;
  vi.restoreAllMocks();
});

describe('print', () => {
  it('offers printing for every document, not for broken files or tabs without a file', () => {
    const el = document.createElement('div');
    setActive('a.json', 'initiative', el);
    expect(canPrintDocument()).toBe(true);
    setActive('a.json', 'statSheet', el);
    expect(canPrintDocument()).toBe(true);
    setActive('notes.md', null, el);
    expect(canPrintDocument()).toBe(true);
    setActive('broken.json', null, el);
    expect(canPrintDocument()).toBe(false);
    expect(printDocument()).toBe(false);
    useWorkspace.setState({ api: { activePanel: { params: {}, view: { content: { element: el } } } } as never });
    expect(canPrintDocument()).toBe(false);
  });

  it('prints a text file rendered in full, not a copy of its editor', () => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => void cb(0));
    vi.stubGlobal('print', vi.fn());
    const editor = document.createElement('div');
    editor.textContent = 'only the visible lines';
    setActive('notes/Session one.md', null, editor, '# Recap\n\nThe party met the *goblins*.');
    expect(printDocument()).toBe(true);
    const root = document.getElementById('print-root')!;
    expect(root.querySelector('h1')!.textContent).toBe('Session one');
    expect(root.textContent).toContain('The party met the goblins.');
    expect(root.textContent).not.toContain('only the visible lines');
    window.dispatchEvent(new Event('afterprint'));
    expect(document.getElementById('print-root')).toBeNull();
    vi.unstubAllGlobals();
  });

  it('copies the sheet into #print-root, prints and cleans up afterwards', () => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => void cb(0));
    const print = vi.fn();
    vi.stubGlobal('print', print);
    const el = document.createElement('div');
    el.innerHTML = '<h1>Goblin</h1><input type="text">';
    el.querySelector('input')!.value = 'AC 15';
    setActive('goblin.json', 'statSheet', el);

    expect(printDocument()).toBe(true);
    const root = document.getElementById('print-root')!;
    expect(root.querySelector('h1')!.textContent).toBe('Goblin');
    expect(root.querySelector('input')!.getAttribute('value')).toBe('AC 15');
    expect(document.body.dataset).toHaveProperty('printing');
    expect(print).toHaveBeenCalledOnce();

    window.dispatchEvent(new Event('afterprint'));
    expect(document.getElementById('print-root')).toBeNull();
    expect(document.body.dataset).not.toHaveProperty('printing');
    vi.unstubAllGlobals();
  });
});
