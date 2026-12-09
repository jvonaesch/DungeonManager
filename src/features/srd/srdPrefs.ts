import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SrdEditionChoice } from './srdApi';

/**
 * Remembers the rules edition last searched in the SRD panel; all editions by default.
 * See docs/ui/SRD Import.md
 */
export const useSrdPrefs = create<{ edition: SrdEditionChoice; setEdition: (edition: SrdEditionChoice) => void }>()(
  persist((set) => ({ edition: 'all', setEdition: (edition) => set({ edition }) }), {
    name: 'dm-srd',
    // Version 2 made "all editions" the default: earlier choices are reset to it once.
    version: 2,
    migrate: () => ({ edition: 'all' }),
    partialize: (s) => ({ edition: s.edition }),
  }),
);
