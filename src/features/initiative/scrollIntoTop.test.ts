import { afterEach, describe, expect, it, vi } from 'vitest';
import { scrollIntoTop, scrollTargetFor, SCROLL_MARGIN } from './scrollIntoTop';

describe('scrollTargetFor', () => {
  it('puts the element at the top, leaving a small margin', () => {
    expect(scrollTargetFor({ offset: 300, scrollTop: 100, scrollHeight: 2000, clientHeight: 500 })).toBe(
      400 - SCROLL_MARGIN,
    );
  });

  it('scrolls back up to an element above the visible part', () => {
    expect(scrollTargetFor({ offset: -200, scrollTop: 600, scrollHeight: 2000, clientHeight: 500 }, 0)).toBe(400);
  });

  it('stops at the bottom for elements near the end', () => {
    expect(scrollTargetFor({ offset: 1700, scrollTop: 0, scrollHeight: 2000, clientHeight: 500 })).toBe(1500);
  });

  it('never goes above the top or scrolls content that fits', () => {
    expect(scrollTargetFor({ offset: 2, scrollTop: 0, scrollHeight: 2000, clientHeight: 500 })).toBe(0);
    expect(scrollTargetFor({ offset: 300, scrollTop: 0, scrollHeight: 400, clientHeight: 500 })).toBe(0);
  });
});

describe('scrollIntoTop', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    delete document.documentElement.dataset.motion;
  });

  function setup() {
    const area = document.createElement('div');
    area.style.overflowY = 'auto';
    const row = document.createElement('div');
    area.append(row);
    document.body.append(area);
    Object.defineProperties(area, {
      scrollHeight: { value: 2000 },
      clientHeight: { value: 500 },
      scrollTop: { value: 0, writable: true },
    });
    area.getBoundingClientRect = () => ({ top: 50 }) as DOMRect;
    row.getBoundingClientRect = () => ({ top: 650 }) as DOMRect;
    const scrollTo = vi.fn();
    area.scrollTo = scrollTo as unknown as typeof area.scrollTo;
    return { row, scrollTo };
  }

  it('scrolls the nearest scroll area smoothly', () => {
    const { row, scrollTo } = setup();
    scrollIntoTop(row);
    expect(scrollTo).toHaveBeenCalledWith({ top: 600 - SCROLL_MARGIN, behavior: 'smooth' });
  });

  it('jumps without animation when motion is reduced', () => {
    document.documentElement.dataset.motion = 'reduced';
    const { row, scrollTo } = setup();
    scrollIntoTop(row);
    expect(scrollTo).toHaveBeenCalledWith({ top: 600 - SCROLL_MARGIN, behavior: 'auto' });
  });

  it('stops below a sticky header covering the top', () => {
    const { row, scrollTo } = setup();
    scrollIntoTop(row, 120);
    expect(scrollTo).toHaveBeenCalledWith({ top: 600 - 120 - SCROLL_MARGIN, behavior: 'smooth' });
  });
});
