import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { isPhoneViewport } from './layout/phoneLayout';

/** Window state; only `sidebarOpen` and `rightbarOpen` survive a reload. See docs/ui/Window Layout.md */
interface UiState {
  sidebarOpen: boolean;
  /** The right sidebar (backlinks), docs/ui/Backlinks.md. Desktop only; phones show a popup. */
  rightbarOpen: boolean;
  settingsOpen: boolean;
  /** True below the phone breakpoint: one tab, floating buttons, sidebar as a popup. See docs/ui/Phone Layout.md */
  phone: boolean;
  /** Whether the sidebar popup is open in the phone layout. */
  filesOpen: boolean;
  toggleSidebar: () => void;
  setRightbarOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setPhone: (phone: boolean) => void;
  setFilesOpen: (open: boolean) => void;
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      rightbarOpen: false,
      settingsOpen: false,
      phone: isPhoneViewport(),
      filesOpen: false,
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      setRightbarOpen: (rightbarOpen) => set({ rightbarOpen }),
      setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
      setPhone: (phone) => set((s) => (s.phone === phone ? s : { phone, filesOpen: false })),
      setFilesOpen: (filesOpen) => set({ filesOpen }),
    }),
    // Only the sidebar states are saved; dialogs and the phone popup always start closed.
    {
      name: 'dm-ui',
      version: 1,
      partialize: (s) => ({ sidebarOpen: s.sidebarOpen, rightbarOpen: s.rightbarOpen }),
    },
  ),
);
