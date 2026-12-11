import { describe, expect, it } from 'vitest';
import { placePanel } from './placePanel';

const viewport = { width: 1000, height: 800 };
const anchor = { left: 100, right: 300, top: 200, bottom: 230 };

describe('placePanel', () => {
  it('hangs below the anchor when it fits', () => {
    const p = placePanel(anchor, { width: 400, height: 300 }, viewport);
    expect(p).toMatchObject({ left: 100, top: 234, width: 400, maxHeight: 300 });
  });

  it('flips above when there is no room below but enough above', () => {
    const p = placePanel({ ...anchor, top: 600, bottom: 630 }, { width: 400, height: 300 }, viewport);
    expect(p.top).toBe(600 - 4 - 300);
    expect(p.maxHeight).toBe(300);
  });

  it('takes the larger side and scrolls when it fits nowhere', () => {
    const p = placePanel({ ...anchor, top: 100, bottom: 130 }, { width: 400, height: 900 }, viewport);
    expect(p.top).toBe(134);
    expect(p.maxHeight).toBe(800 - 130 - 4 - 8);
  });

  it('stays inside the window horizontally and shrinks on narrow windows', () => {
    expect(placePanel({ ...anchor, left: 900 }, { width: 400, height: 100 }, viewport).left).toBe(1000 - 400 - 8);
    const narrow = placePanel(anchor, { width: 400, height: 100 }, { width: 300, height: 800 });
    expect(narrow).toMatchObject({ left: 8, width: 284 });
  });

  it('keeps the panel on screen when its anchor is scrolled out of view', () => {
    const p = placePanel({ ...anchor, top: -500, bottom: -470 }, { width: 400, height: 300 }, viewport);
    expect(p.top).toBeGreaterThanOrEqual(8);
    expect(p.top + p.maxHeight).toBeLessThanOrEqual(792);
  });
});
