import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useDropHighlight } from './useDropHighlight';

describe('useDropHighlight', () => {
  it.each(['drop', 'dragend'])('clears on a %s anywhere in the window', (type) => {
    const { result } = renderHook(() => useDropHighlight());
    act(() => result.current[1](true));
    expect(result.current[0]).toBe(true);
    act(() => {
      window.dispatchEvent(new Event(type));
    });
    expect(result.current[0]).toBe(false);
  });
});
