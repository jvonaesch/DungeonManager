import { describe, expect, it } from 'vitest';
import { draggedPaths, DRAG_PATHS_TYPE, DRAG_TYPE } from './actions';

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
