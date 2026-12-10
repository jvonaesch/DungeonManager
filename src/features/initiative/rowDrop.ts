/**
 * Reordering initiative cards by drag and drop. See docs/ui/Initiative View.md#Reordering
 */

/** Drag data of a participant card being reordered: `{ initiative: path, id }`. */
export const PARTICIPANT_DRAG_TYPE = 'application/x-dm-participant';

/** Where a card dragged over another lands: before it (top third), after it (bottom third) or swapped (middle). */
export function rowDropPlace(rect: { top: number; height: number }, y: number): 'before' | 'after' | 'swap' {
  if (rect.height <= 0) return 'swap';
  const f = (y - rect.top) / rect.height;
  return f < 1 / 3 ? 'before' : f > 2 / 3 ? 'after' : 'swap';
}
