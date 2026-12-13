import { describe, expect, it } from 'vitest';
import { contextMenu, draggedPaths, DRAG_PATHS_TYPE, DRAG_TYPE, newFileMenu } from './actions';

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
    expect(labels.slice(0, 2)).toEqual(['New file', 'New folder']);
    expect(labels.filter((l) => l.startsWith('New '))).toEqual(['New file', 'New folder']);
    const sub = items[0];
    expect(sub !== 'separator' && 'submenu' in sub && sub.submenu.map((i) => i !== 'separator' && i.label)).toEqual(
      newFileMenu('creatures').map((i) => i !== 'separator' && i.label),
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
