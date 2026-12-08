import { z } from 'zod';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useCampaign } from '../campaign/campaignStore';
import type { CampaignFs } from '../campaign/fs/types';
import type { Feature } from '../../types/statSheet';

/**
 * Feature library: features and traits saved for re-use on other stat sheets. Each campaign has its own
 * library (a file in the campaign folder); the global library is kept in this browser and shared by all
 * campaigns. Using a global feature copies it into the campaign library. See docs/ui/Feature Library.md
 */
export type LibraryScope = 'campaign' | 'global';

export const FEATURE_LIBRARY_FILE = '.dungeon-manager/feature-library.json';
const FEATURE_LIBRARY_VERSION = 1;

const libraryFeatureSchema = z.object({
  name: z.string(),
  description: z.string(),
  source: z.string().optional(),
});

const fileSchema = z.object({
  version: z.literal(FEATURE_LIBRARY_VERSION),
  features: z.array(z.unknown()),
});

/** Only the shared fields of a feature are kept in the library, without empty optional ones. */
export function toLibraryFeature(feature: Feature): Feature {
  const name = feature.name.trim();
  const source = feature.source?.trim();
  return source ? { name, description: feature.description, source } : { name, description: feature.description };
}

const key = (name: string) => name.trim().toLocaleLowerCase();

function sortByName(features: Feature[]): Feature[] {
  return features.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
}

/** Adds a feature, replacing one with the same name (case does not matter). Sorted by name. */
export function upsertFeature(list: readonly Feature[], feature: Feature): Feature[] {
  const entry = toLibraryFeature(feature);
  return sortByName([...list.filter((f) => key(f.name) !== key(entry.name)), entry]);
}

export function removeFeature(list: readonly Feature[], name: string): Feature[] {
  return list.filter((f) => key(f.name) !== key(name));
}

export function hasFeature(list: readonly Feature[], name: string): boolean {
  return list.some((f) => key(f.name) === key(name));
}

/** Features whose name, source or description contain every word of the query. */
export function searchFeatures(list: readonly Feature[], query: string): Feature[] {
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...list];
  return list.filter((f) => {
    const text = `${f.name} ${f.source ?? ''} ${f.description}`.toLocaleLowerCase();
    return words.every((w) => text.includes(w));
  });
}

/** Reads a library file. Entries that are not features are skipped; null if the file is not usable at all. */
export function parseFeatureLibrary(text: string): Feature[] | null {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  const result = fileSchema.safeParse(json);
  if (!result.success) return null;
  const features: Feature[] = [];
  for (const item of result.data.features) {
    const parsed = libraryFeatureSchema.safeParse(item);
    if (parsed.success && parsed.data.name.trim()) features.push(toLibraryFeature(parsed.data));
  }
  return sortByName(features);
}

export function serializeFeatureLibrary(features: readonly Feature[]): string {
  return JSON.stringify({ version: FEATURE_LIBRARY_VERSION, features: features.map(toLibraryFeature) }, null, 2) + '\n';
}

/** Used for campaigns whose folder cannot be written (read-only snapshots). */
function storageKey(fs: CampaignFs): string {
  return `dm-feature-library:${fs.name}`;
}

interface FeatureLibraryState {
  /** Library of the open campaign (empty without one). */
  campaign: Feature[];
  /** Library of this browser, shared by all campaigns. */
  global: Feature[];
  error: string | null;
  /** Reads the library of the open campaign. */
  load: () => Promise<void>;
  /** Saves a feature to a library, replacing one with the same name. */
  save: (scope: LibraryScope, feature: Feature) => Promise<boolean>;
  remove: (scope: LibraryScope, name: string) => Promise<boolean>;
  /** Replaces the entry named `oldName` (renames allowed). Fails if the new name is taken by another entry. */
  update: (scope: LibraryScope, oldName: string, feature: Feature) => Promise<boolean>;
  /**
   * Returns a copy of a library feature to put on a sheet. A global feature is copied into the campaign
   * library first (unless the campaign already has one with that name).
   */
  use: (scope: LibraryScope, feature: Feature) => Promise<Feature>;
}

export const useFeatureLibrary = create<FeatureLibraryState>()(
  persist(
    (set, get) => {
      async function writeCampaign(features: Feature[]): Promise<boolean> {
        const fs = useCampaign.getState().fs;
        set({ campaign: features, error: null });
        if (!fs) return false;
        try {
          if (fs.writable) await fs.writeText(FEATURE_LIBRARY_FILE, serializeFeatureLibrary(features));
          else localStorage.setItem(storageKey(fs), serializeFeatureLibrary(features));
          return true;
        } catch (e) {
          set({ error: `Could not save the feature library: ${(e as Error).message}` });
          return false;
        }
      }

      return {
        campaign: [],
        global: [],
        error: null,

        load: async () => {
          const fs = useCampaign.getState().fs;
          let text: string | null = fs
            ? await fs.readText(FEATURE_LIBRARY_FILE).then(
                (r) => r.text,
                () => null,
              )
            : null;
          if (fs && text === null && !fs.writable) text = localStorage.getItem(storageKey(fs));
          // Ignore the answer if another campaign was opened in the meantime.
          if (useCampaign.getState().fs !== fs) return;
          set({ campaign: (text !== null && parseFeatureLibrary(text)) || [], error: null });
        },

        save: async (scope, feature) => {
          if (!feature.name.trim()) {
            set({ error: 'Give the feature a name before saving it to the library.' });
            return false;
          }
          if (scope === 'global') {
            set({ global: upsertFeature(get().global, feature), error: null });
            return true;
          }
          return writeCampaign(upsertFeature(get().campaign, feature));
        },

        remove: async (scope, name) => {
          if (scope === 'global') {
            set({ global: removeFeature(get().global, name) });
            return true;
          }
          return writeCampaign(removeFeature(get().campaign, name));
        },

        update: async (scope, oldName, feature) => {
          const list = scope === 'global' ? get().global : get().campaign;
          if (!feature.name.trim()) {
            set({ error: 'Give the feature a name.' });
            return false;
          }
          if (key(feature.name) !== key(oldName) && hasFeature(list, feature.name)) {
            set({ error: `The library already has a feature called “${feature.name.trim()}”.` });
            return false;
          }
          const next = upsertFeature(removeFeature(list, oldName), feature);
          if (scope === 'global') {
            set({ global: next, error: null });
            return true;
          }
          return writeCampaign(next);
        },

        use: async (scope, feature) => {
          if (scope === 'global' && useCampaign.getState().fs && !hasFeature(get().campaign, feature.name))
            await writeCampaign(upsertFeature(get().campaign, feature));
          return { ...toLibraryFeature(feature) };
        },
      };
    },
    // Only the global library is kept in this browser; the campaign library lives in the campaign folder.
    { name: 'dm-feature-library', version: 1, partialize: (s) => ({ global: s.global }) },
  ),
);

// Each campaign has its own library: reload it whenever another campaign is opened or closed.
useCampaign.subscribe((state, previous) => {
  if (state.fs !== previous.fs) void useFeatureLibrary.getState().load();
});
