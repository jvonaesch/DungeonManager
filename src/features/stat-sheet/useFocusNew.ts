import { useRef } from 'react';

/**
 * Focuses an input once it mounts after `request(key)`, e.g. the empty name of a row that was just added so
 * the user can type right away. `ref(key)` goes on the input.
 */
export function useFocusNew() {
  const pending = useRef<string | null>(null);
  return {
    request: (key: string) => {
      pending.current = key;
    },
    ref: (key: string) => (el: { focus: () => void } | null) => {
      if (el && pending.current === key) {
        pending.current = null;
        el.focus();
      }
    },
  };
}
