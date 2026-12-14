import { create } from 'zustand';
import type { LibraryKind } from './libraryPicker';
import type { LibraryScope } from './libraryStore';

/** The library entry shown large in `LibraryCardPopup` (null: closed). See docs/ui/Library Links.md#Library card */
export interface LibraryCardTarget {
  kind: LibraryKind;
  name: string;
  /** The library to look in first; the other one is the fallback. */
  scope?: LibraryScope;
}

export const useLibraryCard = create<{ target: LibraryCardTarget | null }>(() => ({ target: null }));

/** Shows a library entry as a maximised card. */
export function openLibraryCard(target: LibraryCardTarget): void {
  useLibraryCard.setState({ target });
}

export function closeLibraryCard(): void {
  useLibraryCard.setState({ target: null });
}
