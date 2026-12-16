import { useEffect, useState } from 'react';

/**
 * Edits a single row of a list (an attack, feature or spell) in view mode: the row shows its edit form until it is
 * finished (Done button or Escape). See docs/ui/Stat Sheet View.md#Editing a single row
 */
export function useRowEdit() {
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  return {
    /** Whether row `i` is being edited. */
    is: (i: number) => open === i,
    start: (i: number) => setOpen(i),
    stop: () => setOpen(null),
    /** Rows moved or removed shift the index: forget the row instead of editing a wrong one. */
    reset: () => setOpen(null),
  };
}
