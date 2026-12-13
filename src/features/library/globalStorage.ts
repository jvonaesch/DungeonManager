import { createJSONStorage, type StateStorage } from 'zustand/middleware';

/**
 * The desktop app (Electron) gives the page the global library files in its installation folder (see
 * desktop/preload.cjs and docs/setup/Desktop App.md#Global library). Elsewhere the global libraries stay in the
 * browser's local storage.
 */
export interface DesktopLibraryFiles {
  readLibrary: (name: string) => string | null;
  writeLibrary: (name: string, text: string) => void;
}

const desktopFiles = (): DesktopLibraryFiles | undefined =>
  typeof window === 'undefined'
    ? undefined
    : (window as unknown as { dungeonManagerDesktop?: DesktopLibraryFiles }).dungeonManagerDesktop;

/**
 * Storage of a global library: the file in the installation folder in the desktop app. A library that only exists in the
 * local storage (from before) is read from there once and then written to the file.
 */
export function globalLibraryStorage(files: DesktopLibraryFiles | undefined = desktopFiles()): StateStorage {
  if (!files) return localStorage;
  return {
    getItem: (name) => files.readLibrary(name) || localStorage.getItem(name),
    setItem: (name, value) => files.writeLibrary(name, value),
    removeItem: (name) => files.writeLibrary(name, ''),
  };
}

export const globalJsonStorage = () => createJSONStorage(() => globalLibraryStorage());
