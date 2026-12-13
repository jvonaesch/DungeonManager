import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { copyItem, moveItems, moveRows, removeRow, swapItems, swapRows, toggleRow, useFoldedRows } from './foldRows';

describe('toggleRow', () => {
  it('adds and removes a row', () => {
    const once = toggleRow(new Set([1]), 2);
    expect([...once]).toEqual([1, 2]);
    expect([...toggleRow(once, 1)]).toEqual([2]);
  });
});

describe('removeRow', () => {
  it('drops the row and shifts later rows', () => {
    expect([...removeRow(new Set([0, 2, 3]), 2)].sort()).toEqual([0, 2]);
  });
});

describe('swapping rows', () => {
  it('moves the unfolded state and the items together', () => {
    expect([...swapRows(new Set([1, 4]), 1, 2)].sort()).toEqual([2, 4]);
    expect(swapItems(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(swapItems(['a', 'b'], 1, 2)).toEqual(['a', 'b']);
  });
});

describe('moving rows', () => {
  it('moves the item and keeps the unfolded state with the rows', () => {
    expect(moveItems(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItems(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(moveItems(['a', 'b'], 0, 5)).toEqual(['a', 'b']);
    expect([...moveRows(new Set([0, 2]), 0, 2)].sort()).toEqual([1, 2]);
    expect([...moveRows(new Set([1, 3]), 3, 1)].sort()).toEqual([1, 2]);
  });
});

describe('useFoldedRows', () => {
  it('keeps at most one row open in view mode', () => {
    const { result } = renderHook(() => useFoldedRows());
    act(() => result.current.toggleOpen(1));
    expect(result.current.open).toBe(1);
    act(() => result.current.toggleOpen(2));
    expect(result.current.open).toBe(2);
    act(() => result.current.toggleOpen(2));
    expect(result.current.open).toBeNull();
  });

  it('folds edit rows independently and follows removals', () => {
    const { result } = renderHook(() => useFoldedRows());
    act(() => {
      result.current.toggle(0);
      result.current.expand(3);
    });
    expect(result.current.isExpanded(0)).toBe(true);
    expect(result.current.isExpanded(3)).toBe(true);
    act(() => result.current.remove(1));
    expect(result.current.isExpanded(0)).toBe(true);
    expect(result.current.isExpanded(2)).toBe(true);
    expect(result.current.isExpanded(3)).toBe(false);
  });
});

describe('copyItem', () => {
  it('puts a copy where a move would have put the row and keeps the original', () => {
    expect(copyItem(['a', 'b', 'c'], 0, 2)).toEqual(['a', 'b', 'c', 'a']);
    expect(copyItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b', 'c']);
    expect(copyItem(['a'], 3, 0)).toEqual(['a']);
  });
});
