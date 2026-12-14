import type { LibraryKind } from './libraryPicker';
import type { LibraryScope } from './libraryStore';
import { useFeatureLibrary } from './featureLibrary';
import { useSpellLibrary } from './spellLibrary';
import { useItemLibrary } from './itemLibrary';
import { useTableLibrary } from './tableLibrary';
import { useSheetLibrary } from './sheetLibrary';

/**
 * Markdown links into the libraries: `[[library:spell/Goblin Gamble]]`, `[[library:Goblin Gamble|the spell]]` (any kind)
 * and `[text](library:item/Rope)`. The kind word (`feature`, `spell`, `item`, `table`, `sheet`) is optional; without it
 * the kinds are searched in that order. The global library is searched before the campaign library. See
 * docs/ui/Library Links.md#Links in texts
 */
export interface LibraryRef {
  kind?: LibraryKind;
  name: string;
}

const KIND_WORDS: Record<string, LibraryKind> = {
  feature: 'features',
  features: 'features',
  spell: 'spells',
  spells: 'spells',
  item: 'items',
  items: 'items',
  table: 'tables',
  tables: 'tables',
  sheet: 'sheets',
  sheets: 'sheets',
  creature: 'sheets',
  character: 'sheets',
};

/** The word written in a link for each kind. */
export const KIND_WORD: Record<LibraryKind, string> = {
  features: 'feature',
  spells: 'spell',
  items: 'item',
  tables: 'table',
  sheets: 'sheet',
};

/** The kinds a link without a kind word looks through, in order. */
const SEARCH_ORDER: LibraryKind[] = ['spells', 'items', 'features', 'tables', 'sheets'];

const PREFIX = /^library:/i;

/** Whether a `[[target]]` or an `href` is written as a library link. */
export const isLibraryRef = (text: string) => PREFIX.test(text.trim());

/** `library:spell/Name` (or `library:Name`) read as a reference; null for anything else or without a name. */
export function parseLibraryRef(text: string): LibraryRef | null {
  const trimmed = text.trim();
  if (!PREFIX.test(trimmed)) return null;
  let rest = trimmed.replace(PREFIX, '');
  try {
    rest = decodeURIComponent(rest);
  } catch {
    // Not percent-encoded: keep as written.
  }
  const slash = rest.indexOf('/');
  const kind = slash > 0 ? KIND_WORDS[rest.slice(0, slash).trim().toLowerCase()] : undefined;
  const name = (kind ? rest.slice(slash + 1) : rest).trim();
  return name ? (kind ? { kind, name } : { name }) : null;
}

/** The text between `[[` and `]]` for an entry: `library:spell/Goblin Gamble`. */
export const libraryRefText = (kind: LibraryKind, name: string) => `library:${KIND_WORD[kind]}/${name.trim()}`;

/** A library entry that a reference found. */
export interface LibraryHit {
  kind: LibraryKind;
  scope: LibraryScope;
  name: string;
}

const same = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/** The (loaded) libraries of a kind as lists of names, global first. */
function namesOf(kind: LibraryKind): { scope: LibraryScope; names: string[] }[] {
  const stores = {
    features: useFeatureLibrary,
    spells: useSpellLibrary,
    items: useItemLibrary,
    tables: useTableLibrary,
    sheets: useSheetLibrary,
  }[kind].getState() as { global: { name: string }[]; campaign: { name: string }[] };
  return [
    { scope: 'global', names: stores.global.map((e) => e.name) },
    { scope: 'campaign', names: stores.campaign.map((e) => e.name) },
  ];
}

/** The library entry a reference points at, or null when no loaded library has it. */
export function findLibraryEntry(ref: LibraryRef): LibraryHit | null {
  for (const kind of ref.kind ? [ref.kind] : SEARCH_ORDER)
    for (const { scope, names } of namesOf(kind)) {
      const name = names.find((n) => same(n, ref.name));
      if (name !== undefined) return { kind, scope, name };
    }
  return null;
}

/**
 * What a `[[Name]]` link means when no file of the campaign has that name: the library entry of that name, if there is
 * one. A file that is synced to a library entry (an item file, say) can thus be linked by its name and still opens
 * the entry once the file is gone.
 */
export const libraryFallback = (name: string): LibraryHit | null => (name.trim() ? findLibraryEntry({ name }) : null);

/** Whether the text between `[[` and `]]` (or a `library:` href) names something in a library, or a library entry stands in for a missing file. */
export function libraryTargetKnown(target: string): boolean {
  const ref = parseLibraryRef(target);
  return isLibraryRef(target) ? !!ref && !!findLibraryEntry(ref) : !!libraryFallback(target);
}

/** Changes whenever one of the libraries changes, so views that draw links can refresh. */
export function useLibraryRevision(): string {
  const parts = [
    useFeatureLibrary((s) => s.global),
    useFeatureLibrary((s) => s.campaign),
    useSpellLibrary((s) => s.global),
    useSpellLibrary((s) => s.campaign),
    useItemLibrary((s) => s.global),
    useItemLibrary((s) => s.campaign),
    useTableLibrary((s) => s.global),
    useTableLibrary((s) => s.campaign),
    useSheetLibrary((s) => s.global),
    useSheetLibrary((s) => s.campaign),
  ];
  return parts.map((p) => p.length).join(',');
}

/** The entry of a reference, kept up to date while the libraries load or change. */
export function useLibraryHit(ref: LibraryRef | null): LibraryHit | null {
  useLibraryRevision();
  return ref ? findLibraryEntry(ref) : null;
}

/** Every entry of the loaded libraries as a `[[library:…]]` link (a name in both libraries once), for the `[[` completion. */
export function librarySuggestions(): { insert: string; label: string; detail: string }[] {
  const out: { insert: string; label: string; detail: string }[] = [];
  const seen = new Set<string>();
  for (const kind of SEARCH_ORDER)
    for (const { names } of namesOf(kind))
      for (const name of names) {
        const insert = libraryRefText(kind, name);
        const id = insert.toLocaleLowerCase();
        if (seen.has(id)) continue;
        seen.add(id);
        out.push({ insert, label: name, detail: `${KIND_WORD[kind]} · library` });
      }
  return out;
}
