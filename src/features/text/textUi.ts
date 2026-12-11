import { create } from 'zustand';

/**
 * A heading a link asked to scroll to (`[[Note#Heading]]`, `[text](note.md#heading)`, `[[#Heading]]`). The Text view of
 * that file scrolls to it once it shows the text, then clears the request. See docs/ui/Text View.md#Links
 */
export const useTextUi = create<{
  anchor: { path: string; heading: string } | null;
  scrollTo: (path: string, heading: string) => void;
  clear: () => void;
}>((set) => ({
  anchor: null,
  scrollTo: (path, heading) => set({ anchor: heading ? { path, heading } : null }),
  clear: () => set({ anchor: null }),
}));
