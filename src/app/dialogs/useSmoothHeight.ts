import { useEffect, type RefObject } from 'react';

/**
 * Smooth resizing: when the height of `box` changes because of what is inside it (a field that wraps onto more lines,
 * a row of rolled dice, the *Natural 20!* line appearing, the body of a popup changing), it animates from the old height to the new one, so everything
 * below it slides along instead of jumping. Not with reduced motion (`--duration` is 0 then).
 */
/** The id of the animations of `Reveal`, which a box that animates its height leaves alone. */
export const REVEAL_ANIMATION = 'reveal';

export function useSmoothHeight(box: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined' || typeof el.animate !== 'function') return;
    // The height the box has when nothing is animating.
    let settled = el.getBoundingClientRect().height;
    const observer = new ResizeObserver(() => {
      // While the animation runs the height is the animated one: nothing to learn from it.
      if (el.getAnimations().length) return;
      const after = el.getBoundingClientRect().height;
      // A widget enlarging in or shrinking out (`Reveal`) changes the height by itself, frame by frame: just follow it.
      if (el.getAnimations({ subtree: true }).some((a) => a.id === REVEAL_ANIMATION)) {
        settled = after;
        return;
      }
      const before = settled;
      settled = after;
      const duration = parseFloat(getComputedStyle(el).getPropertyValue('--duration')) * 2;
      if (!duration || Math.abs(before - after) < 0.5 || before <= 0) return;
      const release = muteScrollbars(el);
      const animation = el.animate(
        [
          { height: `${before}px`, overflow: 'hidden' },
          { height: `${after}px`, overflow: 'hidden' },
        ],
        { duration, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
      );
      // The content may have changed again meanwhile: the box then ends at whatever its natural height is.
      animation.addEventListener('cancel', release);
      animation.addEventListener('finish', () => {
        release();
        settled = el.getBoundingClientRect().height;
      });
    });
    observer.observe(el);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Hides the scrollbars of the box, its ancestors and its descendants that don't need one at the final size (measured now,
 * the layout already has it), so a scrollbar doesn't flash up while the box is in between. Returns the undo.
 * Scrollbars that are needed at the end are left alone.
 */
function muteScrollbars(el: HTMLElement): () => void {
  const muted: HTMLElement[] = [];
  const consider = (node: HTMLElement) => {
    if (node.style.overflowY === 'hidden') return;
    const overflow = getComputedStyle(node).overflowY;
    if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight <= node.clientHeight + 1) {
      node.style.overflowY = 'hidden';
      muted.push(node);
    }
  };
  for (let node: HTMLElement | null = el; node && node !== document.body; node = node.parentElement) consider(node);
  el.querySelectorAll<HTMLElement>('*').forEach(consider);
  return () => muted.forEach((node) => (node.style.overflowY = ''));
}
