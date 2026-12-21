import { useEffect } from 'react';

/**
 * Scrolls while something is dragged near the edge of a scrollable area (a tile, the sidebar, a list): the
 * closer the pointer is to the edge, the faster. The innermost area that can still scroll that way wins, so a
 * list at its end hands over to the tile around it. See docs/ui/Window Layout.md#Dragging
 */

/** How far from an edge (px) scrolling starts; at most a quarter of the area, so small areas keep a middle. */
const EDGE = 48;
/** Pixels per frame right at the edge. */
const MAX_SPEED = 18;
/** No dragover for this long (ms): the drag left the window or ended without an event; stop scrolling. */
const IDLE = 250;

/** Scroll speed along one axis for a pointer at `pos` in an area from `start` to `end` (negative: back). */
export function edgeSpeed(start: number, end: number, pos: number): number {
  if (pos < start || pos > end) return 0;
  const edge = Math.min(EDGE, (end - start) / 4);
  if (edge <= 0) return 0;
  if (pos < start + edge) return -Math.ceil(MAX_SPEED * (1 - (pos - start) / edge)) || 0;
  if (pos > end - edge) return Math.ceil(MAX_SPEED * (1 - (end - pos) / edge)) || 0;
  return 0;
}

const scrolls = (overflow: string) => overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay';

/** How far `el` can scroll along one axis in direction `speed` (clamped to what is left). */
function along(el: Element, axis: 'x' | 'y', speed: number): number {
  if (!speed) return 0;
  const style = getComputedStyle(el);
  if (!scrolls(axis === 'y' ? style.overflowY : style.overflowX)) return 0;
  const [pos, size, view] =
    axis === 'y' ? [el.scrollTop, el.scrollHeight, el.clientHeight] : [el.scrollLeft, el.scrollWidth, el.clientWidth];
  const room = speed < 0 ? pos : size - view - pos;
  return room > 0 ? Math.sign(speed) * Math.min(Math.abs(speed), room) : 0;
}

/** The scrollable area around `target` to scroll for a pointer at (x, y), and by how much, or null. */
export function findDragScroll(
  target: Element | null,
  x: number,
  y: number,
): { el: Element; dx: number; dy: number } | null {
  for (let el = target; el && el !== document.documentElement; el = el.parentElement) {
    const rect = el.getBoundingClientRect();
    const dx = along(el, 'x', edgeSpeed(rect.left, rect.right, x));
    const dy = along(el, 'y', edgeSpeed(rect.top, rect.bottom, y));
    if (dx || dy) return { el, dx, dy };
  }
  return null;
}

/** Installs the edge scrolling for every drag in the app (mounted once in App). */
export function useDragScroll(): void {
  useEffect(() => {
    let point: { x: number; y: number; at: number } | null = null;
    let frame = 0;
    const stop = () => {
      point = null;
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const step = () => {
      frame = 0;
      if (!point || performance.now() - point.at > IDLE) return stop();
      const hit = findDragScroll(document.elementFromPoint(point.x, point.y), point.x, point.y);
      if (hit) hit.el.scrollBy(hit.dx, hit.dy);
      frame = requestAnimationFrame(step);
    };
    const onDragOver = (e: DragEvent) => {
      point = { x: e.clientX, y: e.clientY, at: performance.now() };
      if (!frame) frame = requestAnimationFrame(step);
    };
    document.addEventListener('dragover', onDragOver, { capture: true, passive: true });
    document.addEventListener('drop', stop, true);
    document.addEventListener('dragend', stop, true);
    return () => {
      stop();
      document.removeEventListener('dragover', onDragOver, true);
      document.removeEventListener('drop', stop, true);
      document.removeEventListener('dragend', stop, true);
    };
  }, []);
}
