import { create } from 'zustand';

/**
 * PWA state: a waiting app update, "ready offline", and the browser's install prompt.
 * Filled by registerPwa.ts; shown by PwaNotice and the install buttons. See docs/setup/PWA and Release.md
 */

/** Chromium's `beforeinstallprompt` event (not in the TypeScript DOM types). */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PwaState {
  /** A new version is downloaded and waits for a reload. */
  needRefresh: boolean;
  /** The app is cached and works offline (shown once after the first install of the service worker). */
  offlineReady: boolean;
  /** Set while the browser offers installing the app. */
  installEvent: InstallPromptEvent | null;
  /** Running as an installed app (standalone window). */
  installed: boolean;
  /** Running as the packaged desktop app (docs/setup/Desktop App.md). */
  desktop: boolean;
  /** Running as the Android app (docs/setup/Android App.md). */
  android: boolean;
  /** Activates the waiting service worker and reloads. Set by registerPwa.ts. */
  applyUpdate: () => Promise<void>;
  dismiss: () => void;
  /** Shows the browser's install dialog. Returns whether the user accepted. */
  install: () => Promise<boolean>;
}

export const usePwa = create<PwaState>()((set, get) => ({
  needRefresh: false,
  offlineReady: false,
  installEvent: null,
  installed: false,
  desktop: false,
  android: false,
  applyUpdate: async () => undefined,
  dismiss: () => set({ needRefresh: false, offlineReady: false }),
  install: async () => {
    const event = get().installEvent;
    if (!event) return false;
    await event.prompt();
    const { outcome } = await event.userChoice;
    // The event can only be used once.
    set({ installEvent: null });
    return outcome === 'accepted';
  },
}));
