import type { AnyIconName } from '../../icons/extensionIcons';

/**
 * The palette's modes, chosen by the first character of the search text. See docs/ui/Command Palette.md#Modes
 * - none: files and commands together (recent items while the text is empty)
 * - `>` commands only, `@` files only, `#` library and sources, `/` dice
 */
export type PaletteMode = 'all' | 'commands' | 'files' | 'library' | 'dice';

export const MODE_PREFIXES: Record<string, PaletteMode> = {
  '>': 'commands',
  '@': 'files',
  '#': 'library',
  '/': 'dice',
};

export const MODE_PLACEHOLDERS: Record<PaletteMode, string> = {
  all: 'Open a file, or type > commands · # library · / dice',
  commands: 'Type a command…',
  files: 'Open a file…',
  library: 'Search the library and sources…',
  dice: 'Roll dice, e.g. 2d6+3, or pick a common roll…',
};

/** The mode and the search text without its prefix. */
export function parseQuery(raw: string): { mode: PaletteMode; text: string } {
  const mode = MODE_PREFIXES[raw.charAt(0)];
  return mode ? { mode, text: raw.slice(1).trim() } : { mode: 'all', text: raw.trim() };
}

/** One row of the palette: a command, a file, a library entry, a roll. */
export interface PaletteItem {
  /** Unique in the list. */
  id: string;
  title: string;
  /** Muted text after the title: the folder of a file, the source of an entry. */
  detail?: string;
  /** Hint at the right, e.g. `Ctrl+P`, or `Recent`. */
  shortcut?: string;
  icon?: AnyIconName;
  run: () => void | Promise<void>;
}
