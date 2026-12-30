import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CustomTheme } from './themes';

/** User preferences, saved in localStorage. See docs/ui/Settings.md */
export type ThemePreference = 'system' | 'light' | 'dark';
export type MotionPreference = 'system' | 'reduced' | 'full';
export type ContrastPreference = 'system' | 'more' | 'normal';
export type SheetMode = 'edit' | 'view';
/** What happens when a concentrating participant takes damage in the Initiative view. */
export type ConcentrationPrompt = 'popup' | 'hint' | 'off';

/** What happens to an SRD entry dropped into a card index: ask each time, or always make a card, a file or a library link. */
export type SrdDropDefault = 'ask' | 'card' | 'file' | 'library';

/** Asking whether a character is proficient with a weapon when an attack is made from an item: never, only when the guess is "not proficient", or always. */
export type AttackProficiencyPrompt = 'off' | 'unsure' | 'always';

export interface Settings {
  theme: ThemePreference;
  motion: MotionPreference;
  contrast: ContrastPreference;
  /** Colour and font theme: `default`, `futuristic` or the id of an imported theme. See docs/ui/Settings.md#Colour themes */
  colorTheme: string;
  /** Themes imported from JSON files. */
  customThemes: CustomTheme[];
  /** Mode a Stat Sheet opens in. */
  defaultSheetMode: SheetMode;
  /** List saving throws and skills without proficiency in view mode, per sheet kind (sheets can override it). */
  showUnsetForCharacters: boolean;
  showUnsetForCreatures: boolean;
  /** Show the Notes panel at the bottom of stat sheets, encounters and parties (hidden panels keep their text). */
  showNotes: boolean;
  /** Animate dice in the roll popup (always off when motion is reduced). */
  diceAnimation: boolean;
  /** Keep the dice shuffling until Enter or Stop is pressed instead of stopping after ~0.5 s. */
  keepRolling: boolean;
  /** Every roll opens the full dice popup; off: random table rolls open the simple one (roll, result, Roll again). */
  fullDicePopup: boolean;
  /** Show the minus sign of healing rolls (`-1d8-4`); hidden by default (the button is green instead). */
  showHealingSign: boolean;
  /** Pressing the roll button of a hit die uses one of the dice left. */
  spendHitDieOnRoll: boolean;
  /** Keep a list of recent rolls in the dice popup. */
  rollHistory: boolean;
  /** Concentration save after damage: a popup, a flashy hint on the participant, or nothing. */
  concentrationPrompt: ConcentrationPrompt;
  /**
   * Death saves in the Initiative view: the roll on a dying character's turn and failures from damage at 0 HP.
   * Popup rolls right away and marks failures at once, Hint shows both on the participant first, Off does neither.
   */
  deathSavePrompt: ConcentrationPrompt;
  /** The popup asking whether the character is proficient when adding an attack roll from an item (the answer starts as the program's guess). */
  attackProficiencyPrompt: AttackProficiencyPrompt;
  /** Show the front matter of a note as a table at the top of its rendered text (default off). */
  showFrontMatter: boolean;
  /** Status effects whose rounds ran out are removed when a new initiative round starts, instead of only marked expired. */
  removeExpiredEffects: boolean;
  /** Initiative cards wrap into several columns on wide tiles (otherwise always one column). */
  initiativeColumns: boolean;
  /** Show image files (e.g. portraits) in the sidebar file tree. */
  showImages: boolean;
  /** Show an icon for the type of each file (stat sheet, initiative, …) in the sidebar file tree. */
  showFileIcons: boolean;
  /** Save edits automatically; when off, edits are only saved with Ctrl+S (Cmd+S). */
  autosave: boolean;
  /** How many files keep an undo history (Ctrl+Z / Ctrl+Y); 0 turns undo off. */
  undoFiles: number;
  /** Renaming a document (the name at its top) renames its file too. */
  renameFileWithName: boolean;
  /** Files from the sidebar always open in a new tab, not only with Ctrl+Shift; when off they replace the active tab. */
  alwaysNewTab: boolean;
  /** The toolbar's Library button opens the library as a tab in the active tile instead of a dialog. */
  libraryAsTab: boolean;
  /** The settings open as a tab in the active tile instead of a dialog (not on phones). */
  settingsAsTab: boolean;
  /** Entries dragged out of the library tab stay linked to their library entry; off: they are plain copies. */
  linkLibraryDrops: boolean;
  /** What dragging an SRD entry into a card index does; `ask` shows the choice popup. See docs/ui/SRD Import.md#Dragging */
  srdDrop: SrdDropDefault;
  /** Offer the JSON data actions in menus (e.g. *Show JSON source* in the tile menu). */
  showJsonOptions: boolean;
  /**
   * Turn off all experimental features (today the experimental document types). `null` follows the build: off on the
   * stable site and in the apps, on in the "latest" preview build. See docs/ui/Settings.md#Experimental features
   */
  enableExperimental: boolean | null;
  /**
   * Game system of new campaigns (the *Create a campaign* form starts with it). D&D 5e unless changed; campaigns that
   * exist keep their own. See docs/concepts/Game Systems.md#Campaign configuration
   */
  defaultSystem: string;
}

export const defaultSettings: Settings = {
  theme: 'system',
  motion: 'full',
  contrast: 'system',
  colorTheme: 'default',
  customThemes: [],
  defaultSheetMode: 'view',
  showUnsetForCharacters: true,
  showUnsetForCreatures: false,
  showNotes: true,
  diceAnimation: true,
  keepRolling: false,
  fullDicePopup: false,
  showHealingSign: false,
  spendHitDieOnRoll: true,
  rollHistory: false,
  concentrationPrompt: 'hint',
  deathSavePrompt: 'hint',
  attackProficiencyPrompt: 'unsure',
  showFrontMatter: false,
  removeExpiredEffects: false,
  initiativeColumns: false,
  showImages: false,
  showFileIcons: true,
  autosave: true,
  undoFiles: 20,
  renameFileWithName: true,
  showJsonOptions: false,
  alwaysNewTab: false,
  libraryAsTab: true,
  settingsAsTab: true,
  linkLibraryDrops: true,
  srdDrop: 'ask',
  enableExperimental: null,
  defaultSystem: 'dnd5e',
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
    {
      name: 'dm-settings',
      version: 6,
      // v2: the concentration default moved from "popup" to "hint"; saved defaults follow it.
      // v5: the library opens as a tab by default; the setting was off by default for a few hours, so a saved "off" is the old default.
      // v6: motion defaults to "full": with "system" the transitions were off on every device whose OS has animations
      // turned off (Windows "Animation effects", Android "Remove animations"), which is the usual state on desktop and Android.
      // v3: `sheetNotes` ('bottom' | 'column' | 'hidden') became the on/off setting `showNotes`.
      migrate: (saved, version) => {
        const state = saved as Partial<Settings> & { sheetNotes?: string };
        if (version < 3) {
          state.showNotes = state.sheetNotes !== 'hidden';
          delete state.sheetNotes;
        }
        // v4: `disableExperimental` became its opposite, `enableExperimental` (null still follows the build).
        const old = state as { disableExperimental?: boolean | null };
        if ('disableExperimental' in old) {
          if (typeof old.disableExperimental === 'boolean') state.enableExperimental = !old.disableExperimental;
          delete old.disableExperimental;
        }
        if (version < 5 && state.libraryAsTab === false) state.libraryAsTab = true;
        if (version < 2 && state.concentrationPrompt === 'popup') state.concentrationPrompt = 'hint';
        if (version < 6 && state.motion === 'system') state.motion = 'full';
        return state as SettingsState;
      },
    },
  ),
);
