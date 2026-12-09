import { useState } from 'react';

/** Flips row `i` in a set of unfolded rows. */
export function toggleRow(rows: ReadonlySet<number>, i: number): ReadonlySet<number> {
  const next = new Set(rows);
  if (!next.delete(i)) next.add(i);
  return next;
}

/** Removing row `i` drops it and shifts the indexes of the rows after it. */
export function removeRow(rows: ReadonlySet<number>, i: number): ReadonlySet<number> {
  return new Set([...rows].filter((j) => j !== i).map((j) => (j > i ? j - 1 : j)));
}

/**
 * Folding of a list of rows such as features or spells. View mode: at most one row open (`open`, `toggleOpen`).
 * Edit mode: each row folds on its own (`isExpanded`, `toggle`); new rows are unfolded with `expand`.
 * See docs/ui/Stat Sheet View.md
 */
export function useFoldedRows() {
  const [open, setOpen] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set());
  return {
    open,
    toggleOpen: (i: number) => setOpen((current) => (current === i ? null : i)),
    isExpanded: (i: number) => expanded.has(i),
    toggle: (i: number) => setExpanded((rows) => toggleRow(rows, i)),
    expand: (i: number) => setExpanded((rows) => new Set(rows).add(i)),
    /** Call before removing row `i` from the list. */
    remove: (i: number) => {
      setExpanded((rows) => removeRow(rows, i));
      setOpen(null);
    },
  };
}
