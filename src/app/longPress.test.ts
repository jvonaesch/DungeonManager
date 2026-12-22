import { afterEach, describe, expect, it, vi } from 'vitest';
import { installLongPressContextMenu } from './longPress';

const IPAD =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

function touch(type: string, el: Element, x = 5, y = 5) {
  const e = new Event(type, { bubbles: true, cancelable: true }) as Event & { touches: unknown[] };
  e.touches = type === 'touchend' ? [] : [{ clientX: x, clientY: y }];
  el.dispatchEvent(e);
}

describe('installLongPressContextMenu', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'maxTouchPoints');
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('turns a held touch on an iPad (Mac user agent, touch screen) into a contextmenu event', () => {
    vi.useFakeTimers();
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPAD);
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5, configurable: true });
    const stop = installLongPressContextMenu();
    const el = document.createElement('div');
    document.body.append(el);
    const seen = vi.fn();
    el.addEventListener('contextmenu', seen);
    touch('touchstart', el);
    vi.advanceTimersByTime(600);
    expect(seen).toHaveBeenCalledTimes(1);
    stop();
  });

  it('does nothing when the finger moves or lifts early', () => {
    vi.useFakeTimers();
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPAD);
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5, configurable: true });
    const stop = installLongPressContextMenu();
    const el = document.createElement('div');
    document.body.append(el);
    const seen = vi.fn();
    el.addEventListener('contextmenu', seen);
    touch('touchstart', el);
    touch('touchmove', el, 50, 50);
    vi.advanceTimersByTime(600);
    touch('touchstart', el);
    vi.advanceTimersByTime(100);
    touch('touchend', el);
    vi.advanceTimersByTime(600);
    expect(seen).not.toHaveBeenCalled();
    stop();
  });

  it('is off on a normal desktop', () => {
    vi.useFakeTimers();
    const stop = installLongPressContextMenu();
    const el = document.createElement('div');
    document.body.append(el);
    const seen = vi.fn();
    el.addEventListener('contextmenu', seen);
    touch('touchstart', el);
    vi.advanceTimersByTime(600);
    expect(seen).not.toHaveBeenCalled();
    stop();
  });
});
