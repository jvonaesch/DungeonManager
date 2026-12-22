/**
 * What this browser can do with campaign folders, and a precise explanation when it cannot write to them.
 * See docs/concepts/Browser Support.md
 */
import { isNativeApp } from '../../app/pwa/native';

/** How a picked campaign folder is opened. */
export type FolderSupport =
  /** Read and write the folder in place (File System Access API). */
  | 'folder'
  /** Copy the folder into the browser's private storage (OPFS) and edit it there; export as .zip. */
  | 'browser-copy'
  /** Read the folder once, read-only. */
  | 'snapshot';

export interface BrowserEnv {
  userAgent: string;
  /** https or localhost; folder access and private storage need it. */
  secure: boolean;
  /** `window.showDirectoryPicker` exists. */
  folderPicker: boolean;
  /** Brave (it hides the folder picker behind a flag). */
  brave: boolean;
  /** Private storage (OPFS) with writable files (`createWritable`). */
  browserStorage: boolean;
  /** The Android app, which picks folders through the system folder picker (see docs/setup/Android App.md). */
  native?: boolean;
  /** `navigator.maxTouchPoints`: iPadOS asks for desktop sites by default and then claims to be a Mac, but has a touch screen. */
  touchPoints?: number;
}

export function currentEnv(): BrowserEnv {
  const w = typeof window === 'undefined' ? undefined : window;
  const nav = typeof navigator === 'undefined' ? undefined : navigator;
  return {
    userAgent: nav?.userAgent ?? '',
    secure: w?.isSecureContext ?? false,
    folderPicker: !!w && 'showDirectoryPicker' in w,
    brave: !!nav && 'brave' in nav,
    browserStorage: browserStorageWritable(),
    native: isNativeApp(),
    touchPoints: nav?.maxTouchPoints ?? 0,
  };
}

/** OPFS is there and its files can be written from the page (not only from workers, as in older Safari). */
export function browserStorageWritable(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.storage?.getDirectory === 'function' &&
    typeof FileSystemFileHandle !== 'undefined' &&
    'createWritable' in FileSystemFileHandle.prototype
  );
}

export function folderSupport(env: BrowserEnv = currentEnv()): FolderSupport {
  if (env.folderPicker || env.native) return 'folder';
  return env.browserStorage ? 'browser-copy' : 'snapshot';
}

export type BrowserName = 'Firefox' | 'Safari' | 'Brave' | 'Edge' | 'Opera' | 'Chrome' | 'other';

export function browserName(env: BrowserEnv): BrowserName {
  const ua = env.userAgent;
  if (env.brave) return 'Brave';
  if (/Firefox\/|FxiOS\//.test(ua)) return 'Firefox';
  if (/Edg(e|A|iOS)?\//.test(ua)) return 'Edge';
  if (/OPR\/|Opera/.test(ua)) return 'Opera';
  if (/Chrome\/|CriOS\//.test(ua)) return 'Chrome';
  if (/Safari\//.test(ua)) return 'Safari';
  return 'other';
}

/** iPhone and iPad: every browser there uses Safari's engine (iPadOS may claim to be a Mac). */
export function isAppleMobile(env: BrowserEnv): boolean {
  if (/iPhone|iPad|iPod/.test(env.userAgent)) return true;
  // iPadOS in "desktop website" mode (the default on iPad): a Mac user agent, but a touch screen (real Macs have none).
  return /Macintosh/.test(env.userAgent) && (/Mobile\//.test(env.userAgent) || (env.touchPoints ?? 0) > 1);
}

export function isAndroid(env: BrowserEnv): boolean {
  return /Android/.test(env.userAgent);
}

/** Why folders cannot be edited in place in this browser; null when they can. */
export function folderLimitReason(env: BrowserEnv = currentEnv()): string | null {
  if (env.folderPicker || env.native) return null;
  if (!env.secure)
    return 'Folder access needs a secure connection: this page was opened over plain http. Open it over https (or on localhost).';
  if (isAppleMobile(env))
    return 'On iPhone and iPad every browser uses Safari’s engine, which does not let websites write to folders on your device.';
  const name = browserName(env);
  if (name === 'Brave')
    return 'Brave switches folder access off by default. Turn on brave://flags/#file-system-access-api and restart Brave to edit folders directly.';
  if (name === 'Firefox') return 'Firefox does not let websites write to folders on your device.';
  if (name === 'Safari') return 'Safari does not let websites write to folders on your device.';
  if (isAndroid(env))
    return 'This Android browser does not let websites write to folders on your device (Chrome 132 and later can).';
  return 'This browser does not let websites write to folders on your device.';
}

/** What the app does instead, given the limitation. */
export function fallbackHint(env: BrowserEnv = currentEnv()): string {
  return folderSupport(env) === 'browser-copy'
    ? 'Opened folders are copied into this browser’s storage, where you can edit them; “Export as .zip” in the campaign menu saves a copy back to your device.'
    : 'Opened folders are read-only here. Chrome, Edge, Opera or the desktop app can edit them directly.';
}
