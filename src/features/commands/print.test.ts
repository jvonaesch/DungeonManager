import { afterEach, describe, expect, it, vi } from 'vitest';
import { useWorkspace } from '../workspace/workspaceStore';
import { useDocuments } from '../documents/documentStore';
import { canPrintSheet, printSheet } from './print';

function setActive(path: string, type: 'statSheet' | 'initiative', element: HTMLElement) {
  useDocuments.setState({
    docs: { [path]: { parsed: { status: 'valid', type } } } as unknown as ReturnType<
      typeof useDocuments.getState
    >['docs'],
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
  it('only offers printing for a stat sheet tab', () => {
    const el = document.createElement('div');
    setActive('a.json', 'initiative', el);
    expect(canPrintSheet()).toBe(false);
    expect(printSheet()).toBe(false);
    setActive('a.json', 'statSheet', el);
    expect(canPrintSheet()).toBe(true);
  });

  it('copies the sheet into #print-root, prints and cleans up afterwards', () => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => void cb(0));
    const print = vi.fn();
    vi.stubGlobal('print', print);
    const el = document.createElement('div');
    el.innerHTML = '<h1>Goblin</h1><input type="text">';
    el.querySelector('input')!.value = 'AC 15';
    setActive('goblin.json', 'statSheet', el);

    expect(printSheet()).toBe(true);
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
