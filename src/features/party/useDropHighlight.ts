import { useEffect, useState } from 'react';

/**
 * Whether (or how, e.g. which drop zone) a drop target is highlighted; `false` when not. The highlight is cleared by
 * any drop or drag end anywhere in the window, so it never stays behind when the drop lands on a child that stops the
 * event or outside the target.
 */
export function useDropHighlight<T = true>() {
  const [active, setActive] = useState<T | false>(false);
  useEffect(() => {
    if (!active) return;
    const clear = () => setActive(false);
    window.addEventListener('drop', clear, true);
    window.addEventListener('dragend', clear, true);
    return () => {
      window.removeEventListener('drop', clear, true);
      window.removeEventListener('dragend', clear, true);
    };
  }, [active]);
  return [active, setActive] as const;
}

/** Elements of a card view that take drops themselves (and show their own marker); over them the view is not outlined. */
export const OVER_CARD = '.tables__card, .card-index__item';
