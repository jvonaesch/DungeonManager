import { registerSW } from 'virtual:pwa-register';
import { flushAll } from '../../features/documents/documentStore';
import { isDesktopApp } from './desktop';
import { usePwa, type InstallPromptEvent } from './pwaStore';

/**
 * Registers the service worker (vite-plugin-pwa, "prompt" mode) and listens for the install prompt.
 * Called once from main.tsx; kept out of components so tests never load the virtual module.
 * See docs/setup/PWA and Release.md
 */
export function registerPwa(): void {
  // The desktop app ships its files and updates by download: no service worker, no install prompt.
  if (isDesktopApp()) {
    usePwa.setState({ installed: true, desktop: true });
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
      // Save open files first: the update reloads the page.
      await flushAll();
      await updateSW(true);
    },
  });

  const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  usePwa.setState({ installed: standalone() });
  window.addEventListener('beforeinstallprompt', (e) => {
    // Keep the browser's mini-infobar away; the app offers its own button instead.
    e.preventDefault();
    usePwa.setState({ installEvent: e as InstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => usePwa.setState({ installEvent: null, installed: true }));
}
