/**
 * Scrolls the active participant to the top of its scroll area when the turn changes.
 * See docs/ui/Initiative View.md#Turn change scrolling
 */

/** Space left above the scrolled-to element, so its border and shadow stay visible. */
export const SCROLL_MARGIN = 8;

export interface ScrollMetrics {
  /** Distance of the element's top from the top of the scroll area's visible box. */
  offset: number;
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
}

/**
 * The scroll position that puts the element at the top of the scroll area. Near the end the area
 * cannot scroll that far, so it stops at the bottom instead.
 */
export function scrollTargetFor(
  { offset, scrollTop, scrollHeight, clientHeight }: ScrollMetrics,
  margin = SCROLL_MARGIN,
) {
  const max = Math.max(0, scrollHeight - clientHeight);
  return Math.round(Math.min(max, Math.max(0, scrollTop + offset - margin)));
}

/** The nearest ancestor that scrolls vertically, or the page itself (phone layout). */
export function scrollParentOf(el: Element): Element {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p);
    if ((overflowY === 'auto' || overflowY === 'scroll') && p.scrollHeight > p.clientHeight) return p;
  }
  return document.scrollingElement ?? document.documentElement;
}

function reducedMotion(): boolean {
  const motion = document.documentElement.dataset.motion;
  if (motion) return motion === 'reduced';
  return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Scrolls `el` to the top of its scroll area (or the area all the way down when it is near the end).
 * `covered` is the height of a sticky header at the top of the area: the element lands just below it.
 */
export function scrollIntoTop(el: Element, covered = 0): void {
  const area = scrollParentOf(el);
  const page = area === document.scrollingElement || area === document.documentElement;
  const areaTop = page ? 0 : area.getBoundingClientRect().top;
  const top = scrollTargetFor(
    {
      offset: el.getBoundingClientRect().top - areaTop,
      scrollTop: area.scrollTop,
      scrollHeight: area.scrollHeight,
      clientHeight: page ? window.innerHeight : area.clientHeight,
    },
    SCROLL_MARGIN + covered,
  );
  if (top === Math.round(area.scrollTop)) return;
  area.scrollTo?.({ top, behavior: reducedMotion() ? 'auto' : 'smooth' });
}
