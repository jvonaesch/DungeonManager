import type { LibraryKind } from './libraryPicker';
import type { LibraryScope } from './libraryStore';
import { useFeatureLibrary } from './featureLibrary';
import { useItemLibrary } from './itemLibrary';
import { useSheetLibrary } from './sheetLibrary';
import { useSpellLibrary } from './spellLibrary';
import { useTableLibrary } from './tableLibrary';

/**
 * Links into the library from markdown: `[[library:Fireball]]`, `[[library:spell/Fireball]]` and
 * `[[library:Fireball|the big one]]`. The name is looked up in the campaign library, then the global library; an
 * optional kind before a slash (`feature`, `spell`, `item`, `sheet`, `table`) says which kind of entry. Pressing the
 * link opens the entry as a maximised card. See docs/ui/Library Links.md#Links in text
 */

/** What comes before the name of a library link. */
export const LIBRARY_PREFIX = 'library:';

const KIND_WORDS: Record<string, LibraryKind> = {
  feature: 'features',
  features: 'features',
  spell: 'spells',
  spells: 'spells',
  item: 'items',
  items: 'items',
  sheet: 'sheets',
  sheets: 'sheets',
  'stat sheet': 'sheets',
  creature: 'sheets',
  table: 'tables',
  tables: 'tables',
};

/** Order in which kinds are searched when a link names none. */
const KIND_ORDER: LibraryKind[] = ['spells', 'features', 'items', 'tables', 'sheets'];

const STORES = {
  features: useFeatureLibrary,
  spells: useSpellLibrary,
  items: useItemLibrary,
  sheets: useSheetLibrary,
  tables: useTableLibrary,
} as const;

/** The singular word of a kind, as written in links and shown on cards. */
export const KIND_NOUN: Record<LibraryKind, string> = {
  features: 'feature',
  spells: 'spell',
  items: 'item',
  sheets: 'stat sheet',
  tables: 'table',
};

const key = (name: string) => name.trim().toLocaleLowerCase();

/** A reference to a library entry as written in a link. */
export interface LibraryRef {
  kind?: LibraryKind;
  name: string;
}

/** A library entry that was found. */
export interface LibraryHit {
  kind: LibraryKind;
  scope: LibraryScope;
  name: string;
}

/** Whether the target of a `[[...]]` link is a library link. */
export const isLibraryTarget = (target: string) => target.trim().toLowerCase().startsWith(LIBRARY_PREFIX);

/** The kind and name of a `library:` target, or null when it is not one (or names nothing). */
export function parseLibraryTarget(target: string): LibraryRef | null {
  const trimmed = target.trim();
  if (!isLibraryTarget(trimmed)) return null;
  const rest = trimmed.slice(LIBRARY_PREFIX.length).trim();
  const slash = rest.indexOf('/');
  if (slash > 0) {
    const kind = KIND_WORDS[rest.slice(0, slash).trim().toLowerCase()];
    const name = rest.slice(slash + 1).trim();
    if (kind) return name ? { kind, name } : null;
  }
  return rest ? { name: rest } : null;
}

/**
 * What a `library:` link shows without an alias: just the entry name (`library:spell/Water Walk` shows "Water
 * Walk"). Other targets are returned as they are.
 */
export const libraryLinkLabel = (target: string) => parseLibraryTarget(target)?.name ?? target;

/** The word of a kind in a link: `library:spell/Fireball`. */
const LINK_WORD: Record<LibraryKind, string> = {
  features: 'feature',
  spells: 'spell',
  items: 'item',
  sheets: 'sheet',
  tables: 'table',
};

/** The link text for an entry: `library:spell/Fireball`. */
export const libraryTargetFor = (kind: LibraryKind, name: string) => `${LIBRARY_PREFIX}${LINK_WORD[kind]}/${name}`;

/** Finds the entry of a reference: campaign library before global library, each kind in turn when none is named. */
export function findLibraryEntry(ref: LibraryRef): LibraryHit | null {
  for (const kind of ref.kind ? [ref.kind] : KIND_ORDER) {
    const { global, campaign } = STORES[kind].getState() as {
      global: { name: string }[];
      campaign: { name: string }[];
    };
    for (const [scope, list] of [
      ['campaign', campaign],
      ['global', global],
    ] as const) {
      const entry = list.find((e) => key(e.name) === key(ref.name));
      if (entry) return { kind, scope, name: entry.name };
    }
  }
  return null;
}

/** The entry of a `library:` link target, null when it is not a library link or the entry does not exist. */
export function resolveLibraryTarget(target: string): LibraryHit | null {
  const ref = parseLibraryTarget(target);
  return ref ? findLibraryEntry(ref) : null;
}

/** The entry with `name` in the given library of a kind, undefined when it is missing. */
export function libraryEntryOf(kind: LibraryKind, scope: LibraryScope, name: string): unknown {
  const state = STORES[kind].getState() as { global: { name: string }[]; campaign: { name: string }[] };
  return (scope === 'global' ? state.global : state.campaign).find((e) => key(e.name) === key(name));
}

/**
 * Names the library entry a link of a feature, item or spell points at: the campaign library first, then the global
 * library. A link to a file that also carries a library name (see `libraryFallback`) names the entry too.
 */
export function libraryHitOf(link: { global?: string; library?: string }, kind: LibraryKind): LibraryHit | null {
  if (link.library) return { kind, scope: 'campaign', name: link.library };
  if (link.global) return { kind, scope: 'global', name: link.global };
  return null;
}

/**
 * What a link to a file keeps of the library entry its source is linked to: when a stat sheet links to a card or file
 * that is itself linked to a library entry, the sheet still links to the file, and falls back to the library when the
 * file is gone. See docs/ui/Library Links.md#Fallback to the library
 */
export function libraryFallback(origin: { global?: string; library?: string } | undefined): {
  global?: string;
  library?: string;
} {
  if (origin?.library) return { library: origin.library };
  if (origin?.global) return { global: origin.global };
  return {};
}

/** Re-renders the component whenever a library is read or changed, so links into the library stay up to date. */
export function useLibraryVersion(): void {
  useFeatureLibrary((s) => s.campaign);
  useFeatureLibrary((s) => s.global);
  useSpellLibrary((s) => s.campaign);
  useSpellLibrary((s) => s.global);
  useItemLibrary((s) => s.campaign);
  useItemLibrary((s) => s.global);
  useSheetLibrary((s) => s.campaign);
  useSheetLibrary((s) => s.global);
  useTableLibrary((s) => s.campaign);
  useTableLibrary((s) => s.global);
}

/** Every entry of the libraries as `[[...]]` link text, for the autocomplete: campaign before global, each by name. */
export function librarySuggestions(): { insert: string; name: string; kind: string; scope: LibraryScope }[] {
  const out: { insert: string; name: string; kind: string; scope: LibraryScope }[] = [];
  for (const kind of KIND_ORDER) {
    const state = STORES[kind].getState() as { global: { name: string }[]; campaign: { name: string }[] };
    for (const [scope, list] of [
      ['campaign', state.campaign],
      ['global', state.global],
    ] as const)
      for (const entry of list.filter((e) => !/[\][|#]/.test(e.name)))
        out.push({ insert: libraryTargetFor(kind, entry.name), name: entry.name, kind: KIND_NOUN[kind], scope });
  }
  return out;
}
