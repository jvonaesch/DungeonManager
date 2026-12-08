import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** User preferences, saved in localStorage. See docs/ui/Settings.md */
export type ThemePreference = 'system' | 'light' | 'dark';
export type MotionPreference = 'system' | 'reduced' | 'full';
export type ContrastPreference = 'system' | 'more' | 'normal';
export type SheetMode = 'edit' | 'view';

export interface Settings {
  theme: ThemePreference;
  motion: MotionPreference;
  contrast: ContrastPreference;
  /** Mode a Stat Sheet opens in. */
  defaultSheetMode: SheetMode;
  /** List saving throws and skills without proficiency in view mode (sheets can override it). */
  showUnsetProficiencies: boolean;
  /** Animate dice in the roll popup (always off when motion is reduced). */
  diceAnimation: boolean;
  /** Keep the dice shuffling until Enter or Stop is pressed instead of stopping after ~0.5 s. */
  keepRolling: boolean;
  /** Keep a list of recent rolls in the dice popup. */
  rollHistory: boolean;
  /** Show image files (e.g. portraits) in the sidebar file tree. */
  showImages: boolean;
}

export const defaultSettings: Settings = {
  theme: 'system',
  motion: 'system',
  contrast: 'system',
  defaultSheetMode: 'view',
  showUnsetProficiencies: true,
  diceAnimation: true,
  keepRolling: false,
  rollHistory: true,
  showImages: false,
};

interface SettingsState extends Settings {
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...defaultSettings,
      update: (patch) => set(patch),
      reset: () => set(defaultSettings),
    }),
    { name: 'dm-settings', version: 1 },
  ),
);
