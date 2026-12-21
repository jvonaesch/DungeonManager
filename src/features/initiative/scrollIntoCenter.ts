/**
 * Scrolls the active participant to the middle of its scroll area when the turn changes.
 * See docs/ui/Initiative View.md#Turn change scrolling
 */

/** Space kept between a sticky header and an element too tall to centre, so its border and shadow stay visible. */
export const SCROLL_MARGIN = 8;

export interface ScrollMetrics {
  /** Distance of the element's top from the top of the scroll area's visible box. */
  offset: number;
  /** The element's height. */
  height: number;
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
}

/**
 * The scroll position that puts the element in the middle of the part of the scroll area not covered by a sticky
 * header (`covered` px at the top). An element taller than that part lands at its top instead, so its start stays in
 * view. Near the start or end the area cannot scroll that far and stops at the top or bottom.
 */
export function scrollTargetFor(
  { offset, height, scrollTop, scrollHeight, clientHeight }: ScrollMetrics,
  covered = 0,
  margin = SCROLL_MARGIN,
) {
  const visible = clientHeight - covered;
  const above = height + 2 * margin > visible ? covered + margin : covered + (visible - height) / 2;
  const max = Math.max(0, scrollHeight - clientHeight);
  return Math.round(Math.min(max, Math.max(0, scrollTop + offset - above)));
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
 * Scrolls `el` to the middle of its scroll area (see {@link scrollTargetFor}). `covered` is the height of a sticky
 * header at the top of the area: the element is centred in the part below it.
 */
export function scrollIntoCenter(el: Element, covered = 0): void {
  const area = scrollParentOf(el);
  const page = area === document.scrollingElement || area === document.documentElement;
  const areaTop = page ? 0 : area.getBoundingClientRect().top;
  const box = el.getBoundingClientRect();
  const top = scrollTargetFor(
    {
      offset: box.top - areaTop,
      height: box.height,
      scrollTop: area.scrollTop,
      scrollHeight: area.scrollHeight,
      clientHeight: page ? window.innerHeight : area.clientHeight,
    },
    covered,
  );
  if (top === Math.round(area.scrollTop)) return;
  area.scrollTo?.({ top, behavior: reducedMotion() ? 'auto' : 'smooth' });
}
