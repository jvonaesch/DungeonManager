import type { LibraryKind } from '../library/libraryPicker';

/** Which tools the head of each kind of card has. See cardTools.tsx */
export type CardToolsKind = 'feature' | 'item' | 'spell' | 'table' | 'stat' | 'file' | 'picture';

export interface CardToolOptions {
  /** The chain icon after the name of a linked card. */
  link: boolean;
  /** The bookmark button (save to a library). */
  library: boolean;
  /** The Enlarge button (the card in a popup). */
  enlarge: boolean;
  /** The `...` menu. */
  options: boolean;
}

const all: CardToolOptions = { link: true, library: true, enlarge: true, options: true };
/** Stat, file and picture cards: no link icon or library button; they enlarge when they have a large view. */
const noLibrary: CardToolOptions = { link: false, library: false, enlarge: true, options: true };

/** Which tools each kind of card shows. Switching one on for a kind is the one change needed to give it to the kind. */
export const CARD_TOOLS: Record<CardToolsKind, CardToolOptions> = {
  feature: all,
  item: all,
  spell: all,
  table: all,
  stat: noLibrary,
  file: noLibrary,
  picture: noLibrary,
};

/** The library kind a card kind links to, where it has libraries. */
export const CARD_LIBRARY_KIND: Partial<Record<CardToolsKind, LibraryKind>> = {
  feature: 'features',
  item: 'items',
  spell: 'spells',
  table: 'tables',
};
