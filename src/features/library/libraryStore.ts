import { z } from 'zod';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useCampaign } from '../campaign/campaignStore';
import type { CampaignFs } from '../campaign/fs/types';
import { globalJsonStorage } from './globalStorage';

/**
 * Shared machinery of the libraries (features, spells, stat sheets): each kind has a campaign library (a file in the
 * campaign folder) and a global library kept in this browser (in the desktop app: in a file in the installation folder). Using a global entry copies it into the
 * campaign library. See docs/ui/Library.md
 */
export type LibraryScope = 'campaign' | 'global';

export interface LibraryConfig<T extends { name: string }> {
  /** Path of the campaign library file, e.g. `.dungeon-manager/feature-library.json`. */
  file: string;
  /** Key of the entry list in the file, e.g. `features`. */
  itemsKey: string;
  /** Name of the browser storage (`localStorage`) for the global library. */
  storageName: string;
  /** What an entry is called in messages, e.g. `feature`. */
  noun: string;
  /** Validates one entry of a library file. */
  schema: z.ZodType<T>;
  /** Keeps only the fields stored in the library (trimmed name, no empty optional fields). */
  normalize: (entry: T) => T;
  /** Text the search looks through. */
  searchText: (entry: T) => string;
  /** Whether using a global entry copies it into the campaign library (default true). */
  copyOnUse?: boolean;
}

const LIBRARY_VERSION = 1;
const key = (name: string) => name.trim().toLocaleLowerCase();

export function libraryHelpers<T extends { name: string }>(config: LibraryConfig<T>) {
  const fileSchema = z.object({ version: z.literal(LIBRARY_VERSION), [config.itemsKey]: z.array(z.unknown()) });

  const sortByName = (list: T[]) =>
    list.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));

  const helpers = {
    /** Adds an entry, replacing one with the same name (case does not matter). Sorted by name. */
    upsert(list: readonly T[], entry: T): T[] {
      const clean = config.normalize(entry);
      return sortByName([...list.filter((e) => key(e.name) !== key(clean.name)), clean]);
    },
    remove(list: readonly T[], name: string): T[] {
      return list.filter((e) => key(e.name) !== key(name));
    },
    has(list: readonly T[], name: string): boolean {
      return list.some((e) => key(e.name) === key(name));
    },
    /** Entries whose search text contains every word of the query. */
    search(list: readonly T[], query: string): T[] {
      const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
      if (!words.length) return [...list];
      return list.filter((e) => {
        const text = config.searchText(e).toLocaleLowerCase();
        return words.every((w) => text.includes(w));
      });
    },
    /** Reads a library file. Invalid entries are skipped; null if the file is not usable at all. */
    parse(text: string): T[] | null {
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        return null;
      }
      const result = fileSchema.safeParse(json);
      if (!result.success) return null;
      const entries: T[] = [];
      for (const item of result.data[config.itemsKey] as unknown[]) {
        const parsed = config.schema.safeParse(item);
        if (parsed.success && parsed.data.name.trim()) entries.push(config.normalize(parsed.data));
      }
      return sortByName(entries);
    },
    serialize(list: readonly T[]): string {
      return (
        JSON.stringify({ version: LIBRARY_VERSION, [config.itemsKey]: list.map(config.normalize) }, null, 2) + '\n'
      );
    },
  };
  return helpers;
}

/** A library entry that was renamed; its links in the campaign's files follow (see `updateLibraryLinks`). */
export interface LibraryRename {
  /** The library's noun: `feature`, `spell`, `item`, `table` or `stat sheet`. */
  noun: string;
  scope: LibraryScope;
  from: string;
  to: string;
}
const renameListeners = new Set<(rename: LibraryRename) => void>();
export function onLibraryRename(listener: (rename: LibraryRename) => void): () => void {
  renameListeners.add(listener);
  return () => renameListeners.delete(listener);
}

export interface LibraryState<T> {
  /** Library of the open campaign (empty without one). */
  campaign: T[];
  /** Library of this browser, shared by all campaigns. */
  global: T[];
  /** Whether the library of the open campaign has been read (links to it can only be judged after that). */
  loaded: boolean;
  error: string | null;
  /** Reads the library of the open campaign. */
  load: () => Promise<void>;
  /** Saves an entry to a library, replacing one with the same name. */
  save: (scope: LibraryScope, entry: T) => Promise<boolean>;
  remove: (scope: LibraryScope, name: string) => Promise<boolean>;
  /** Replaces the entry named `oldName` (renames allowed). Fails if the new name is taken by another entry. */
  update: (scope: LibraryScope, oldName: string, entry: T) => Promise<boolean>;
  /**
   * Returns a copy of a library entry to put on a sheet. A global entry is copied into the campaign
   * library first (unless the campaign already has one with that name).
   */
  use: (scope: LibraryScope, entry: T) => Promise<T>;
}

export function createLibraryStore<T extends { name: string }>(config: LibraryConfig<T>) {
  const h = libraryHelpers(config);
  /** Used for campaigns whose folder cannot be written (read-only snapshots). */
  const storageKey = (fs: CampaignFs) => `${config.storageName}:${fs.name}`;

  const store = create<LibraryState<T>>()(
    persist(
      (set, get) => {
        async function writeCampaign(list: T[]): Promise<boolean> {
          const fs = useCampaign.getState().fs;
          set({ campaign: list, error: null });
          if (!fs) return false;
          try {
            if (fs.writable) await fs.writeText(config.file, h.serialize(list));
            else localStorage.setItem(storageKey(fs), h.serialize(list));
            return true;
          } catch (e) {
            set({ error: `Could not save the ${config.noun} library: ${(e as Error).message}` });
            return false;
          }
        }

        return {
          campaign: [],
          global: [],
          loaded: false,
          error: null,

          load: async () => {
            const fs = useCampaign.getState().fs;
            let text: string | null = fs
              ? await fs.readText(config.file).then(
                  (r) => r.text,
                  () => null,
                )
              : null;
            if (fs && text === null && !fs.writable) text = localStorage.getItem(storageKey(fs));
            // Ignore the answer if another campaign was opened in the meantime.
            if (useCampaign.getState().fs !== fs) return;
            set({ campaign: (text !== null && h.parse(text)) || [], loaded: true, error: null });
          },

          save: async (scope, entry) => {
            if (!entry.name.trim()) {
              set({ error: `Give the ${config.noun} a name before saving it to the library.` });
              return false;
            }
            if (scope === 'global') {
              set({ global: h.upsert(get().global, entry), error: null });
              return true;
            }
            return writeCampaign(h.upsert(get().campaign, entry));
          },

          remove: async (scope, name) => {
            if (scope === 'global') {
              set({ global: h.remove(get().global, name) });
              return true;
            }
            return writeCampaign(h.remove(get().campaign, name));
          },

          update: async (scope, oldName, entry) => {
            const list = scope === 'global' ? get().global : get().campaign;
            if (!entry.name.trim()) {
              set({ error: `Give the ${config.noun} a name.` });
              return false;
            }
            if (key(entry.name) !== key(oldName) && h.has(list, entry.name)) {
              set({ error: `The library already has a ${config.noun} called “${entry.name.trim()}”.` });
              return false;
            }
            const next = h.upsert(h.remove(list, oldName), entry);
            const renamed = oldName.trim() !== entry.name.trim();
            const announce = () =>
              renamed && renameListeners.forEach((l) => l({ noun: config.noun, scope, from: oldName, to: entry.name }));
            if (scope === 'global') {
              set({ global: next, error: null });
              announce();
              return true;
            }
            const ok = await writeCampaign(next);
            if (ok) announce();
            return ok;
          },

          use: async (scope, entry) => {
            if (
              scope === 'global' &&
              config.copyOnUse !== false &&
              useCampaign.getState().fs &&
              !h.has(get().campaign, entry.name)
            )
              await writeCampaign(h.upsert(get().campaign, entry));
            return { ...config.normalize(entry) };
          },
        };
      },
      // Only the global library is kept in this browser; the campaign library lives in the campaign folder.
      { name: config.storageName, version: 1, storage: globalJsonStorage(), partialize: (s) => ({ global: s.global }) },
    ),
  );

  // Each campaign has its own library: reload it whenever another campaign is opened or closed.
  useCampaign.subscribe((state, previous) => {
    if (state.fs !== previous.fs) {
      store.setState({ loaded: false });
      void store.getState().load();
    }
  });

  return store;
}
