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

/** Swapping rows `i` and `j` keeps their unfolded state with them. */
export function swapRows(rows: ReadonlySet<number>, i: number, j: number): ReadonlySet<number> {
  return new Set([...rows].map((r) => (r === i ? j : r === j ? i : r)));
}

/** `items` with the entries at `i` and `j` swapped (out-of-range indexes leave it unchanged). */
export function swapItems<T>(items: readonly T[], i: number, j: number): T[] {
  const next = [...items];
  if (i < 0 || j < 0 || i >= next.length || j >= next.length) return next;
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

/** Index `r` after the row at `from` is moved to `to` (the rows in between shift by one). */
function movedIndex(r: number, from: number, to: number): number {
  if (r === from) return to;
  if (from < to && r > from && r <= to) return r - 1;
  if (from > to && r >= to && r < from) return r + 1;
  return r;
}

/** Moving row `from` to `to` keeps the unfolded state with the rows. */
export function moveRows(rows: ReadonlySet<number>, from: number, to: number): ReadonlySet<number> {
  return new Set([...rows].map((r) => movedIndex(r, from, to)));
}

/** `items` with a copy of the entry at `from` where moving it to `to` would have put it (the original stays). */
export function copyItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  if (from < 0 || to < 0 || from >= next.length || to >= next.length) return next;
  next.splice(from < to ? to + 1 : to, 0, structuredClone(next[from]));
  return next;
}

/** Index of a row after a new row was inserted at `at`. */
export function insertedIndex(r: number, at: number): number {
  return r >= at ? r + 1 : r;
}

/** `items` with the entry at `from` moved to index `to` (out-of-range indexes leave it unchanged). */
export function moveItems<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  if (from < 0 || to < 0 || from >= next.length || to >= next.length) return next;
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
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
    /** Call when rows `i` and `j` swap places (reordering). */
    swap: (i: number, j: number) => {
      setExpanded((rows) => swapRows(rows, i, j));
      setOpen((current) => (current === i ? j : current === j ? i : current));
    },
    /** Call when row `from` moves to index `to` (reordering). */
    move: (from: number, to: number) => {
      setExpanded((rows) => moveRows(rows, from, to));
      setOpen((current) => (current === null ? null : movedIndex(current, from, to)));
    },
    /** Call when a copy of row `from` was inserted where moving it to `to` would have put it. */
    copied: (from: number, to: number) => {
      const at = from < to ? to + 1 : to;
      setExpanded((rows) => new Set([...rows].map((r) => insertedIndex(r, at))));
      setOpen(null);
    },
    /** Call before removing row `i` from the list. */
    remove: (i: number) => {
      setExpanded((rows) => removeRow(rows, i));
      setOpen(null);
    },
  };
}
