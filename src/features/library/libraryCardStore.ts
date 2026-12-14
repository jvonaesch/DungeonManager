import { create } from 'zustand';
import type { LibraryKind } from './libraryPicker';
import type { LibraryScope } from './libraryStore';

/** The library entry that is open as a maximised card (`LibraryEntryCard`), or null. */
export interface LibraryCardTarget {
  kind: LibraryKind;
  scope: LibraryScope;
  name: string;
}

export const useLibraryCard = create<{ target: LibraryCardTarget | null }>(() => ({ target: null }));

/** Opens a library entry as a maximised card. See docs/ui/Library Links.md#The card */
export function openLibraryEntry(target: LibraryCardTarget): void {
  useLibraryCard.setState({ target });
}

export function closeLibraryEntry(): void {
  useLibraryCard.setState({ target: null });
}

/** The library entry that is open in the library's edit popup (`LibraryEntryEditor`), or null. */
export const useLibraryEditor = create<{ target: LibraryCardTarget | null }>(() => ({ target: null }));

/** Opens a library entry in the library's own edit popup. See docs/ui/Library Links.md#The name is a link */
export function editLibraryEntry(target: LibraryCardTarget): void {
  useLibraryEditor.setState({ target });
}

export function closeLibraryEditor(): void {
  useLibraryEditor.setState({ target: null });
}
