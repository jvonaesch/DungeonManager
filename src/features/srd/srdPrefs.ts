import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SrdEdition } from './srdApi';

/** Remembers the rules edition last searched in the SRD panel. See docs/ui/SRD Import.md */
export const useSrdPrefs = create<{ edition: SrdEdition; setEdition: (edition: SrdEdition) => void }>()(
  persist((set) => ({ edition: '2024', setEdition: (edition) => set({ edition }) }), {
    name: 'dm-srd',
    version: 1,
    partialize: (s) => ({ edition: s.edition }),
  }),
);
