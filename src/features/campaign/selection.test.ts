import { describe, expect, it } from 'vitest';
import { neighbour, rangeBetween, toggled, topLevel, visiblePaths } from './selection';
import type { TreeNode } from './fs/types';

const tree: TreeNode[] = [
  {
    kind: 'directory',
    name: 'creatures',
    path: 'creatures',
    children: [
      { kind: 'file', name: 'goblin.json', path: 'creatures/goblin.json', lastModified: 0 },
      { kind: 'file', name: 'orc.json', path: 'creatures/orc.json', lastModified: 0 },
    ],
  },
  { kind: 'file', name: 'aria.json', path: 'aria.json', lastModified: 0 },
  { kind: 'file', name: 'bram.json', path: 'bram.json', lastModified: 0 },
];

describe('selection', () => {
  it('lists only the rows that are shown', () => {
    expect(visiblePaths(tree, {})).toEqual(['creatures', 'aria.json', 'bram.json']);
    expect(visiblePaths(tree, { creatures: true })).toEqual([
      'creatures',
      'creatures/goblin.json',
      'creatures/orc.json',
      'aria.json',
      'bram.json',
    ]);
  });

  it('selects a range in either direction', () => {
    const visible = visiblePaths(tree, { creatures: true });
    expect(rangeBetween(visible, 'creatures/orc.json', 'bram.json')).toEqual([
      'creatures/orc.json',
      'aria.json',
      'bram.json',
    ]);
    expect(rangeBetween(visible, 'aria.json', 'creatures/goblin.json')).toEqual([
      'creatures/goblin.json',
      'creatures/orc.json',
      'aria.json',
    ]);
    expect(rangeBetween(visible, null, 'aria.json')).toEqual(['aria.json']);
    expect(rangeBetween(visible, 'gone.json', 'aria.json')).toEqual(['aria.json']);
  });

  it('toggles a path in and out', () => {
    expect(toggled(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggled(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('drops paths inside other selected folders', () => {
    expect(topLevel(['creatures', 'creatures/goblin.json', 'aria.json', 'creatures-2/x.json'])).toEqual([
      'creatures',
      'aria.json',
      'creatures-2/x.json',
    ]);
  });
});

describe('neighbour', () => {
  const rows = ['a', 'b', 'c'];
  it('moves up and down and stops at the ends', () => {
    expect(neighbour(rows, 'b', 1)).toBe('c');
    expect(neighbour(rows, 'b', -1)).toBe('a');
    expect(neighbour(rows, 'c', 1)).toBe('c');
    expect(neighbour(rows, 'a', -1)).toBe('a');
  });
  it('starts at the first row when there is no current one', () => {
    expect(neighbour(rows, null, 1)).toBe('a');
    expect(neighbour(rows, 'gone', 1)).toBe('a');
    expect(neighbour([], 'a', 1)).toBeNull();
  });
});
