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
  /** Animate dice in the roll popup (always off when motion is reduced). */
  diceAnimation: boolean;
}

export const defaultSettings: Settings = {
  theme: 'system',
  motion: 'system',
  contrast: 'system',
  defaultSheetMode: 'view',
  diceAnimation: true,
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
