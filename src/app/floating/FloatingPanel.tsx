import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { placePanel, type PanelPlace } from './placePanel';

/**
 * A panel that floats over the app, anchored below (or above) an element and kept inside the window; when the
 * window is too small it scrolls. Follows the anchor while the page scrolls or resizes.
 * See docs/ui/Window Layout.md#Floating panels
 */
export function FloatingPanel({
  anchor,
  width = 440,
  className,
  children,
}: {
  anchor: RefObject<HTMLElement | null>;
  width?: number;
  className?: string;
  children: ReactNode;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<PanelPlace | null>(null);

  useLayoutEffect(() => {
    const update = () => {
      const panel = el.current;
      const target = anchor.current;
      if (!panel || !target) return;
      const a = target.getBoundingClientRect();
      // Natural height: the content plus the border (scrollHeight does not include it).
      const natural = { width, height: panel.scrollHeight + (panel.offsetHeight - panel.clientHeight) };
      const next = placePanel(a, natural, { width: window.innerWidth, height: window.innerHeight });
      setPlace((old) =>
        old &&
        old.left === next.left &&
        old.top === next.top &&
        old.width === next.width &&
        old.maxHeight === next.maxHeight
          ? old
          : next,
      );
    };
    update();
    const panel = el.current;
    window.addEventListener('resize', update);
    // Any scrolling container moves the anchor.
    document.addEventListener('scroll', update, true);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    if (panel) {
      observer?.observe(panel);
      for (const child of Array.from(panel.children)) observer?.observe(child);
    }
    return () => {
      window.removeEventListener('resize', update);
      document.removeEventListener('scroll', update, true);
      observer?.disconnect();
    };
  }, [anchor, width]);

  return (
    <div
      ref={el}
      className={`floating-panel ${className ?? ''}`}
      style={
        place
          ? { left: place.left, top: place.top, width: place.width, maxHeight: place.maxHeight }
          : { left: 0, top: 0, width, visibility: 'hidden' }
      }
    >
      {children}
    </div>
  );
}
