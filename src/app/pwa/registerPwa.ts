import { registerSW } from 'virtual:pwa-register';
import { flushAll, hasUnsaved } from '../../features/documents/documentStore';
import { useSettings } from '../../features/settings/settingsStore';
import { confirm } from '../dialogs/confirmStore';
import { isDesktopApp } from './desktop';
import { isNativeApp } from './native';
import { usePwa, type InstallPromptEvent } from './pwaStore';
import { checkApkUpdate } from './apkUpdate';

declare global {
  interface Window {
    /** Desktop app only: saves all open files; called by the Electron main process. */
    __dungeonManagerFlush?: () => Promise<void>;
  }
}

/**
 * Registers the service worker (vite-plugin-pwa, "prompt" mode) and listens for the install prompt.
 * Called once from main.tsx; kept out of components so tests never load the virtual module.
 * See docs/setup/PWA and Release.md
 */
export function registerPwa(): void {
  // The desktop app ships its files and updates by download: no service worker, no install prompt.
  if (isDesktopApp()) {
    usePwa.setState({ installed: true, desktop: true });
    // The desktop updater and the "unsaved changes" question on closing save open files through this
    // (desktop/updater.cjs, docs/setup/Auto Updates.md#Desktop).
    window.__dungeonManagerFlush = async () => void (await flushAll());
    return;
  }
  // The Android app ships its files inside the APK and updates by installing a new APK, which it looks for on
  // GitHub releases (docs/setup/Auto Updates.md#Android).
  if (isNativeApp()) {
    usePwa.setState({ installed: true, android: true });
    void checkApkUpdate();
    return;
  }
  const updateSW = registerSW({
    onNeedRefresh: () => usePwa.setState({ needRefresh: true }),
    onOfflineReady: () => usePwa.setState({ offlineReady: true }),
    onRegisteredSW: (_url, registration) => {
      // Look for a new version every hour while the app stays open (e.g. an installed app on a tablet).
      if (registration) setInterval(() => void registration.update().catch(() => undefined), 60 * 60 * 1000);
    },
  });
  usePwa.setState({
    applyUpdate: async () => {
      // The update reloads the page: save open files first (without autosave, only after asking).
      if (!useSettings.getState().autosave && hasUnsaved()) {
        const ok = await confirm({
          title: 'Save changes before updating?',
          message: 'Some files have unsaved changes. They are saved, then the new version loads.',
          confirmLabel: 'Save and update',
        });
        if (!ok) return;
      }
      await flushAll();
      await updateSW(true);
    },
  });

  const standalone = () =>
    (window.matchMedia?.('(display-mode: standalone)').matches ?? false) ||
    // iOS Safari (Home Screen app) does not report the display mode media query in older versions.
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  usePwa.setState({ installed: standalone() });
  window.addEventListener('beforeinstallprompt', (e) => {
    // Keep the browser's mini-infobar away; the app offers its own button instead.
    e.preventDefault();
    usePwa.setState({ installEvent: e as InstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => usePwa.setState({ installEvent: null, installed: true }));
}
