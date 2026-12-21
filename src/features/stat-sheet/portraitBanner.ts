import { useEffect, type RefObject } from 'react';
import { scrollParentOf } from '../initiative/scrollIntoCenter';

/**
 * Phone portrait banner: the page sweeps up over the portrait as it scrolls, with a clear edge.
 * Sets `--banner-covered` (px) on the header `ref` points to, measured on its portrait: how much of it has scrolled above the top of its scroll area.
 * phone.css shows the image only in the part still visible, centred there. See docs/ui/Stat Sheet View.md#Portrait banner
 */

/** How many pixels of a banner of `height` are above `areaTop` (0 … height). */
export function coveredHeight(areaTop: number, bannerTop: number, height: number): number {
  return Math.min(height, Math.max(0, Math.round(areaTop - bannerTop)));
}

export function usePortraitBanner(ref: RefObject<HTMLElement | null>, active: boolean): void {
  useEffect(() => {
    const banner = ref.current;
    if (!banner || !active) return;
    const area = scrollParentOf(banner);
    const page = area === document.scrollingElement || area === document.documentElement;
    const target: EventTarget = page ? window : area;
    let frame = 0;
    const update = () => {
      frame = 0;
      const areaTop = page ? 0 : area.getBoundingClientRect().top;
      const rect = (banner.querySelector(':scope > .portrait') ?? banner).getBoundingClientRect();
      banner.style.setProperty('--banner-covered', `${coveredHeight(areaTop, rect.top, rect.height)}px`);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    target.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      target.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      banner.style.removeProperty('--banner-covered');
    };
  }, [ref, active]);
}
