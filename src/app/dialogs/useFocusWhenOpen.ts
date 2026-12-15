import { useEffect, type RefObject } from 'react';

const TOUCH_QUERY = '(pointer: coarse)';

/**
 * Focuses a field once its dialog is open. `autoFocus` runs while the parent dialog is still closed (its
 * `showModal()` comes after the component mounts) and `showModal()` then moves the focus to the close button, which
 * on phones dismisses the keyboard again. Skipped on touch screens, where the keyboard would cover the results.
 */
export function useFocusWhenOpen(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (window.matchMedia?.(TOUCH_QUERY).matches) return;
    const frame = requestAnimationFrame(() => ref.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [ref]);
}
