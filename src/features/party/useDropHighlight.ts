import { useEffect, useState } from 'react';

/**
 * Whether a drop target is highlighted. The highlight is cleared by any drop or drag end anywhere in the window, so
 * it never stays behind when the drop lands on a child that stops the event or outside the target.
 */
export function useDropHighlight() {
  const [active, setActive] = useState(false);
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
