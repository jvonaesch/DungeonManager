import { afterEach, describe, expect, it } from 'vitest';
import { edgeSpeed, findDragScroll } from './dragScroll';

describe('edgeSpeed', () => {
  it('is fastest at the edge, zero in the middle and outside', () => {
    expect(edgeSpeed(0, 400, 0)).toBe(-18);
    expect(edgeSpeed(0, 400, 400)).toBe(18);
    expect(edgeSpeed(0, 400, 24)).toBe(-9);
    expect(edgeSpeed(0, 400, 200)).toBe(0);
    expect(edgeSpeed(0, 400, 48)).toBe(0);
    expect(edgeSpeed(0, 400, 500)).toBe(0);
  });

  it('keeps a middle in small areas', () => {
    expect(edgeSpeed(0, 80, 40)).toBe(0);
    expect(edgeSpeed(0, 80, 1)).toBeLessThan(0);
  });
});

/** A box at (0, 0)–(width, height) with the given scroll extent. */
function box(height: number, scrollHeight: number, scrollTop = 0): HTMLElement {
  const el = document.createElement('div');
  el.style.overflowY = scrollHeight > height ? 'auto' : 'visible';
  Object.defineProperty(el, 'clientHeight', { value: height });
  Object.defineProperty(el, 'scrollHeight', { value: scrollHeight });
  Object.defineProperty(el, 'scrollTop', { value: scrollTop, writable: true });
  el.getBoundingClientRect = () => ({ top: 0, bottom: height, left: 0, right: 300 }) as DOMRect;
  // Computed styles need the element in the document.
  document.body.append(el);
  return el;
}

describe('findDragScroll', () => {
  afterEach(() => document.body.replaceChildren());

  it('scrolls the area under the pointer near its bottom edge', () => {
    const tile = box(400, 1000);
    const card = document.createElement('div');
    tile.append(card);
    card.getBoundingClientRect = () => ({ top: 0, bottom: 100, left: 0, right: 300 }) as DOMRect;
    expect(findDragScroll(card, 150, 398)).toMatchObject({ el: tile, dy: expect.any(Number) as number });
    expect(findDragScroll(card, 150, 398)!.dy).toBeGreaterThan(0);
    expect(findDragScroll(card, 150, 200)).toBeNull();
  });

  it('hands over to the outer area when the inner one is at its end', () => {
    const outer = box(400, 1000, 100);
    const inner = box(400, 800, 400);
    outer.append(inner);
    expect(findDragScroll(inner, 150, 398)!.el).toBe(outer);
    expect(findDragScroll(inner, 150, 2)!.el).toBe(inner);
  });

  it('does not scroll past the top', () => {
    const tile = box(400, 1000, 0);
    expect(findDragScroll(tile, 150, 2)).toBeNull();
  });
});
