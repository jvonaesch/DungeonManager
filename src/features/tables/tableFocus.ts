import { create } from 'zustand';

/**
 * A table that should be shown and focused: set when a linked table is clicked, taken by the view of the tables file
 * it is in once that view has the table on screen (a file that is opened first needs a moment to load).
 * See docs/ui/Random Tables View.md#Table entries
 */
interface TableFocusState {
  /** Table id by tables file path. */
  pending: Record<string, string>;
  request: (file: string, id: string) => void;
  /** Takes the request of `file`, if any. */
  take: (file: string) => string | null;
}

export const useTableFocus = create<TableFocusState>((set, get) => ({
  pending: {},
  request: (file, id) => set((s) => ({ pending: { ...s.pending, [file]: id } })),
  take: (file) => {
    const id = get().pending[file];
    if (id === undefined) return null;
    set((s) => {
      const rest = { ...s.pending };
      delete rest[file];
      return { pending: rest };
    });
    return id;
  },
}));
