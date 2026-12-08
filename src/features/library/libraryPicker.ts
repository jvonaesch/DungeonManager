import { create } from 'zustand';
import type { Feature } from '../../types/statSheet';

/** Who receives the picked feature while the feature library dialog is open. */
export const useLibraryPicker = create<{ onPick: ((feature: Feature) => void) | null }>(() => ({ onPick: null }));

/** Opens the feature library dialog; `onPick` gets a copy of the chosen feature. */
export function openFeatureLibrary(onPick: (feature: Feature) => void): void {
  useLibraryPicker.setState({ onPick });
}

export function closeFeatureLibrary(): void {
  useLibraryPicker.setState({ onPick: null });
}
