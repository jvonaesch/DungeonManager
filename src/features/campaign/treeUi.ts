import { create } from 'zustand';
import type { DataFileType } from '../../types/dataFile';

/** Inline editing state of the file tree (rename or create). See docs/ui/Window Layout.md#Sidebar */
export type TreeEdit =
  { mode: 'rename'; path: string } | { mode: 'create'; parent: string; kind: 'folder' | DataFileType } | null;

export const useTreeUi = create<{ edit: TreeEdit; setEdit: (edit: TreeEdit) => void }>((set) => ({
  edit: null,
  setEdit: (edit) => set({ edit }),
}));
