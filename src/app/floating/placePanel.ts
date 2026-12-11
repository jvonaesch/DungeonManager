export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PanelPlace {
  left: number;
  top: number;
  width: number;
  /** Set when the panel does not fit in the window: it scrolls inside this height. */
  maxHeight: number;
}

/**
 * Where a floating panel goes: below its anchor (or above it when there is more room there), left-aligned to it,
 * always inside the window. The panel keeps its natural height when it fits on a side; otherwise it takes the
 * larger side and scrolls. See docs/ui/Window Layout.md#Floating panels
 */
export function placePanel(
  anchor: Box,
  natural: { width: number; height: number },
  viewport: { width: number; height: number },
  margin = 8,
  gap = 4,
): PanelPlace {
  const width = Math.max(0, Math.min(natural.width, viewport.width - 2 * margin));
  const left = Math.max(margin, Math.min(anchor.left, viewport.width - width - margin));
  const below = viewport.height - anchor.bottom - gap - margin;
  const above = anchor.top - gap - margin;
  const fits = (room: number) => natural.height <= room;
  const useBelow = fits(below) || (!fits(above) && below >= above);
  const room = Math.max(0, useBelow ? below : above);
  const height = Math.min(natural.height, room);
  let top = useBelow ? anchor.bottom + gap : anchor.top - gap - height;
  // An anchor scrolled out of sight must not take the panel with it.
  top = Math.max(margin, Math.min(top, viewport.height - height - margin));
  return { left, top, width, maxHeight: Math.max(0, Math.min(height, viewport.height - 2 * margin)) };
}
