import { describe, expect, it } from 'vitest';
import { droppedAsCopy, moveOrCopy, wantsCopy } from './dragCopy';

describe('dragCopy', () => {
  it('moves unless Ctrl or Cmd is held', () => {
    expect(moveOrCopy({ ctrlKey: false })).toBe('move');
    expect(moveOrCopy({ ctrlKey: true })).toBe('copy');
    expect(moveOrCopy({ ctrlKey: false, metaKey: true })).toBe('copy');
    expect(wantsCopy({ ctrlKey: false, metaKey: false })).toBe(false);
  });

  it('reads the effect of the drop', () => {
    expect(droppedAsCopy({ dropEffect: 'copy' })).toBe(true);
    expect(droppedAsCopy({ dropEffect: 'move' })).toBe(false);
  });
});
