import { create } from 'zustand';
import type { Feature } from '../../types/statSheet';
import type { LibrarySpell } from './spellLibrary';

/** The kinds of library entries. */
export type LibraryKind = 'features' | 'spells';

/**
 * State of the library dialog: `pick` adds a feature or spell to a stat sheet (`onPick` gets a copy),
 * `manage` edits the libraries (opened from the toolbar).
 */
export type LibraryDialogState =
  | { mode: 'pick'; kind: 'features'; onPick: (feature: Feature) => void }
  | { mode: 'pick'; kind: 'spells'; onPick: (spell: LibrarySpell) => void }
  | { mode: 'manage' }
  | { mode: null };

export const useLibraryPicker = create<LibraryDialogState>(() => ({ mode: null }));

/** Opens the library dialog to pick a feature; `onPick` gets a copy of the chosen feature. */
export function openFeatureLibrary(onPick: (feature: Feature) => void): void {
  useLibraryPicker.setState({ mode: 'pick', kind: 'features', onPick }, true);
}

/** Opens the library dialog to pick a spell; `onPick` gets a copy of the chosen spell. */
export function openSpellLibrary(onPick: (spell: LibrarySpell) => void): void {
  useLibraryPicker.setState({ mode: 'pick', kind: 'spells', onPick }, true);
}

/** Opens the library dialog to edit the campaign and global libraries. */
export function manageLibrary(): void {
  useLibraryPicker.setState({ mode: 'manage' }, true);
}

export function closeLibrary(): void {
  useLibraryPicker.setState({ mode: null }, true);
}
