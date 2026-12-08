import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Window state that should survive a reload. See docs/ui/Window Layout.md */
interface UiState {
  sidebarOpen: boolean;
  settingsOpen: boolean;
  toggleSidebar: () => void;
  setSettingsOpen: (open: boolean) => void;
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      settingsOpen: false,
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
    }),
    // Only the sidebar state is saved; the settings dialog always starts closed.
    { name: 'dm-ui', version: 1, partialize: (s) => ({ sidebarOpen: s.sidebarOpen }) },
  ),
);
