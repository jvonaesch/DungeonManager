import { describe, expect, it } from 'vitest';
import { addFromLibraryMenu, contextMenu, draggedPaths, DRAG_PATHS_TYPE, DRAG_TYPE, newFileMenu } from './actions';

const transfer = (data: Record<string, string>) => ({
  types: Object.keys(data),
  getData: (t: string) => data[t] ?? '',
});

describe('draggedPaths', () => {
  it('reads all dragged rows, or the single one', () => {
    expect(draggedPaths(transfer({ [DRAG_TYPE]: 'a.json' }))).toEqual(['a.json']);
    expect(
      draggedPaths(transfer({ [DRAG_TYPE]: 'a.json', [DRAG_PATHS_TYPE]: JSON.stringify(['a.json', 'b.json']) })),
    ).toEqual(['a.json', 'b.json']);
    expect(draggedPaths(transfer({ [DRAG_TYPE]: 'a.json', [DRAG_PATHS_TYPE]: 'broken' }))).toEqual(['a.json']);
    expect(draggedPaths(transfer({}))).toEqual([]);
  });
});

describe('contextMenu', () => {
  it('groups the new-file options of a folder in one submenu, next to New folder', () => {
    const items = contextMenu({ kind: 'directory', name: 'creatures', path: 'creatures', children: [] });
    const labels = items.map((i) => (i === 'separator' ? '-' : i.label));
    expect(labels.slice(0, 3)).toEqual(['New file', 'Add from library', 'New folder']);
    expect(labels.filter((l) => l.startsWith('New '))).toEqual(['New file', 'New folder']);
    const sub = items[0];
    expect(sub !== 'separator' && 'submenu' in sub && sub.submenu.map((i) => i !== 'separator' && i.label)).toEqual(
      newFileMenu('creatures', false).map((i) => i !== 'separator' && i.label),
    );
  });
});

describe('addFromLibraryMenu', () => {
  it('offers items and stat sheets from the library and the SRD', () => {
    expect(addFromLibraryMenu().map((i) => i !== 'separator' && i.label)).toEqual([
      'Item from library…',
      'Item from SRD…',
      'Stat Sheet from library…',
      'Stat Sheet from SRD…',
    ]);
  });

  it('is a submenu at the end of the header menu, and replaces the old from-library entries', () => {
    const entries = newFileMenu();
    const last = entries[entries.length - 1];
    expect(last !== 'separator' && 'submenu' in last && last.label).toBe('Add from library');
    expect(entries.some((i) => i !== 'separator' && !('submenu' in i) && /from (library|SRD)/i.test(i.label))).toBe(
      false,
    );
  });
});

describe('newFileMenu', () => {
  it('offers a markdown text next to the data files', () => {
    const labels = newFileMenu().map((i) => i !== 'separator' && i.label);
    expect(labels).toContain('New Text');
    expect(labels.indexOf('New Text')).toBeGreaterThan(labels.indexOf('New Card Index'));
  });

  it('offers the card index, but no longer random tables or spell lists', () => {
    const labels = newFileMenu().map((i) => i !== 'separator' && i.label);
    expect(labels).toContain('New Card Index');
    expect(labels.some((l) => typeof l === 'string' && /random tables|spell list/i.test(l))).toBe(false);
  });
});
