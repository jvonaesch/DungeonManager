import { create } from 'zustand';
import type { DataFileType } from '../../types/dataFile';
import type { StatSheet } from '../../types/statSheet';

/** Inline editing state of the file tree (rename or create). See docs/ui/Window Layout.md#Sidebar */
export type TreeEdit =
  | { mode: 'rename'; path: string }
  /** `template`: a stat sheet from the library that the new file starts from. */
  | { mode: 'create'; parent: string; kind: 'folder' | DataFileType; template?: StatSheet }
  | null;

export const useTreeUi = create<{ edit: TreeEdit; setEdit: (edit: TreeEdit) => void }>((set) => ({
  edit: null,
  setEdit: (edit) => set({ edit }),
}));
