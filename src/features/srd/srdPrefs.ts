import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SrdSource } from './srdSources';

/**
 * Remembers the source last searched in the SRD panel; all sources by default.
 * See docs/ui/SRD Import.md#Sources
 */
export const useSrdPrefs = create<{ source: SrdSource; setSource: (source: SrdSource) => void }>()(
  persist((set) => ({ source: 'all', setSource: (source) => set({ source }) }), {
    name: 'dm-srd',
    // Version 2 made "all editions" the default; version 3 turned the edition into a source (same values).
    version: 3,
    migrate: (state, version) => {
      const edition = (state as { edition?: unknown } | null)?.edition;
      return { source: version === 2 && (edition === '2014' || edition === '2024') ? edition : 'all' };
    },
    partialize: (s) => ({ source: s.source }),
  }),
);
