/**
 * Where a member card dragged over another card lands: near an edge it goes before (top, left) or after (bottom,
 * right) that card and the others move to make room; over the middle the two cards swap places.
 * See docs/ui/Party View.md#Adding, moving and removing members
 */
export type DropZone = 'top' | 'bottom' | 'left' | 'right' | 'swap';

/** Share of the card's width or height that counts as its edge. */
const EDGE = 0.2;

export function dropZone(
  rect: { left: number; top: number; width: number; height: number },
  x: number,
  y: number,
): DropZone {
  if (rect.width <= 0 || rect.height <= 0) return 'swap';
  const fx = (x - rect.left) / rect.width;
  const fy = (y - rect.top) / rect.height;
  if (fy < EDGE) return 'top';
  if (fy > 1 - EDGE) return 'bottom';
  if (fx < EDGE) return 'left';
  if (fx > 1 - EDGE) return 'right';
  return 'swap';
}

/** Whether the zone puts the dragged card after the target card. */
export const isAfter = (zone: DropZone) => zone === 'bottom' || zone === 'right';

/**
 * Whether dropping the card at index `from` on the card at index `on` in this zone would leave the order as it is (on
 * itself, or before the next / after the previous card), which therefore isn't shown as a drop target.
 */
export function isNoopDrop(from: number, on: number, zone: DropZone): boolean {
  if (from < 0) return false;
  if (from === on) return true;
  return isAfter(zone) ? from === on + 1 : zone !== 'swap' && from === on - 1;
}
