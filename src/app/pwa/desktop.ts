/**
 * Detects the packaged desktop app (Electron), which serves the app from app://dungeon-manager.
 * There the service worker and the browser's install prompt are not used. See docs/setup/Desktop App.md
 */
export function isDesktopApp(location: Pick<Location, 'protocol' | 'host'> = window.location): boolean {
  return location.protocol === 'app:' && location.host === 'dungeon-manager';
}
