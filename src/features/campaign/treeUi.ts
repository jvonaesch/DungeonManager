import { create } from 'zustand';
import type { NewFileKind } from '../../types/dataFile';
import type { StatSheet } from '../../types/statSheet';
import type { ItemFile } from '../../types/item';

/** Inline editing state of the file tree (rename or create). See docs/ui/Window Layout.md#Sidebar */
export type TreeEdit =
  | { mode: 'rename'; path: string }
  /** `template`: a stat sheet or item from the library that the new file starts from. */
  | { mode: 'create'; parent: string; kind: 'folder' | NewFileKind; template?: StatSheet | ItemFile }
  | null;

export const useTreeUi = create<{ edit: TreeEdit; setEdit: (edit: TreeEdit) => void }>((set) => ({
  edit: null,
  setEdit: (edit) => set({ edit }),
}));
