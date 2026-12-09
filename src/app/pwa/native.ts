import { Capacitor } from '@capacitor/core';

/**
 * Detects the Android app (Capacitor), which ships the web build inside the APK.
 * There the service worker and the browser's install prompt are not used, and campaign folders go through
 * the native folder picker. See docs/setup/Android App.md
 */
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}
