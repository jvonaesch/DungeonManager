import { create } from 'zustand';
import type { Feature } from '../../types/statSheet';

/**
 * State of the feature library dialog: `pick` adds a feature to a stat sheet (`onPick` gets a copy),
 * `manage` edits both libraries (opened from the toolbar).
 */
export type LibraryDialogState =
  { mode: 'pick'; onPick: (feature: Feature) => void } | { mode: 'manage' } | { mode: null };

export const useLibraryPicker = create<LibraryDialogState>(() => ({ mode: null }));

/** Opens the feature library dialog to pick a feature; `onPick` gets a copy of the chosen feature. */
export function openFeatureLibrary(onPick: (feature: Feature) => void): void {
  useLibraryPicker.setState({ mode: 'pick', onPick }, true);
}

/** Opens the feature library dialog to edit the campaign and global libraries. */
export function manageFeatureLibrary(): void {
  useLibraryPicker.setState({ mode: 'manage' }, true);
}

export function closeFeatureLibrary(): void {
  useLibraryPicker.setState({ mode: null }, true);
}
