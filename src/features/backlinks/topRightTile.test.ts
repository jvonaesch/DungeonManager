import { describe, expect, it } from 'vitest';
import { topRightTile } from './topRightTile';

describe('topRightTile', () => {
  it('picks the topmost of the tiles reaching furthest right', () => {
    expect(
      topRightTile([
        { id: 'left', top: 0, right: 400 },
        { id: 'bottom', top: 300, right: 800 },
        { id: 'top', top: 0, right: 799.5 },
      ]),
    ).toBe('top');
  });

  it('has no tile without tiles', () => {
    expect(topRightTile([])).toBeNull();
  });
});
