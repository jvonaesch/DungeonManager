import { afterEach, describe, expect, it, vi } from 'vitest';
import { scrollIntoCenter, scrollTargetFor, SCROLL_MARGIN } from './scrollIntoCenter';

describe('scrollTargetFor', () => {
  it('puts the element in the middle of the visible part', () => {
    // A 100 px card 300 px below the visible top of a 500 px area: 200 px stay above it.
    expect(scrollTargetFor({ offset: 300, height: 100, scrollTop: 100, scrollHeight: 2000, clientHeight: 500 })).toBe(
      200,
    );
  });

  it('centres in the part below a sticky header', () => {
    // 120 px covered: the visible part is 380 px, so 140 px of it stay above the card.
    expect(
      scrollTargetFor({ offset: 300, height: 100, scrollTop: 100, scrollHeight: 2000, clientHeight: 500 }, 120),
    ).toBe(400 - 120 - 140);
  });

  it('puts an element taller than the visible part at its top', () => {
    expect(
      scrollTargetFor({ offset: 300, height: 600, scrollTop: 100, scrollHeight: 2000, clientHeight: 500 }, 120),
    ).toBe(400 - 120 - SCROLL_MARGIN);
  });

  it('scrolls back up to an element above the visible part', () => {
    expect(scrollTargetFor({ offset: -200, height: 100, scrollTop: 600, scrollHeight: 2000, clientHeight: 500 })).toBe(
      200,
    );
  });

  it('stops at the top and the bottom', () => {
    expect(scrollTargetFor({ offset: 100, height: 100, scrollTop: 0, scrollHeight: 2000, clientHeight: 500 })).toBe(0);
    expect(scrollTargetFor({ offset: 1800, height: 100, scrollTop: 0, scrollHeight: 2000, clientHeight: 500 })).toBe(
      1500,
    );
    expect(scrollTargetFor({ offset: 300, height: 50, scrollTop: 0, scrollHeight: 400, clientHeight: 500 })).toBe(0);
  });
});

describe('scrollIntoCenter', () => {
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
    row.getBoundingClientRect = () => ({ top: 650, height: 100 }) as DOMRect;
    const scrollTo = vi.fn();
    area.scrollTo = scrollTo as unknown as typeof area.scrollTo;
    return { row, scrollTo };
  }

  it('scrolls the nearest scroll area smoothly', () => {
    const { row, scrollTo } = setup();
    scrollIntoCenter(row);
    expect(scrollTo).toHaveBeenCalledWith({ top: 600 - 200, behavior: 'smooth' });
  });

  it('jumps without animation when motion is reduced', () => {
    document.documentElement.dataset.motion = 'reduced';
    const { row, scrollTo } = setup();
    scrollIntoCenter(row);
    expect(scrollTo).toHaveBeenCalledWith({ top: 400, behavior: 'auto' });
  });

  it('centres below a sticky header covering the top', () => {
    const { row, scrollTo } = setup();
    scrollIntoCenter(row, 120);
    expect(scrollTo).toHaveBeenCalledWith({ top: 600 - 120 - 140, behavior: 'smooth' });
  });
});
