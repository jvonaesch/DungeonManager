import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { create } from 'zustand';
import { flushAll } from '../../features/documents/documentStore';
import { compareVersions, parseVersion } from './version';

/**
 * Android app updates from GitHub releases: on start, look for a newer release with an APK, offer it, download it
 * (native, SHA-256 checked) and install it through Android's PackageInstaller. Every step has a time limit
(LIMITS) and ends in a visible error instead of hanging. Android only installs it over the app when it is signed
 * with the same key (the ANDROID_KEY* secrets). Shown by ApkUpdateNotice. See docs/setup/Auto Updates.md#Android
 * Java side: android/app/src/main/java/io/github/jvonaesch/dungeonmanager/AppUpdatePlugin.java
 */

export const RELEASES_API = 'https://api.github.com/repos/jvonaesch/DungeonManager/releases?per_page=20';
const SKIPPED_KEY = 'dungeon-manager.apk-update.skipped';

interface AppUpdatePlugin {
  getInfo(): Promise<{ versionName: string; canInstall: boolean }>;
  download(options: { url: string; sha256?: string }): Promise<void>;
  install(): Promise<{ started: boolean }>;
  addListener(
    event: 'downloadProgress',
    listener: (progress: { received: number; total: number }) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    event: 'installStatus',
    listener: (event: { status: 'confirm' | 'success' | 'cancelled' | 'failure'; message?: string }) => void,
  ): Promise<PluginListenerHandle>;
}

export const AppUpdate = registerPlugin<AppUpdatePlugin>('AppUpdate');

export interface ApkRelease {
  version: string;
  url: string;
  /** Hex SHA-256 from GitHub's asset digest, when GitHub reports one. */
  sha256?: string;
  size: number;
  notesUrl: string;
}

interface GitHubAsset {
  name: string;
  browser_download_url: string;
  size: number;
  digest?: string | null;
}
interface GitHubRelease {
  tag_name: string;
  draft: boolean;
  html_url: string;
  assets: GitHubAsset[];
}

/** The newest release (drafts skipped, pre-releases included) with an APK that is newer than `current`, or null. */
export function findApkRelease(releases: unknown, current: string): ApkRelease | null {
  let best: ApkRelease | null = null;
  for (const release of Array.isArray(releases) ? (releases as GitHubRelease[]) : []) {
    if (!release || release.draft || typeof release.tag_name !== 'string' || !parseVersion(release.tag_name)) continue;
    const apk = (release.assets ?? []).find((a) => a.name.endsWith('-android.apk'));
    if (!apk) continue;
    const version = release.tag_name.replace(/^v/, '');
    if (compareVersions(version, current) <= 0 || (best && compareVersions(version, best.version) <= 0)) continue;
    const digest = /^sha256:([0-9a-f]{64})$/.exec(apk.digest ?? '');
    best = { version, url: apk.browser_download_url, sha256: digest?.[1], size: apk.size, notesUrl: release.html_url };
  }
  return best;
}

export type ApkUpdateStatus =
  'idle' | 'available' | 'downloading' | 'ready' | 'permission' | 'installing' | 'confirm' | 'error';

/** Time limits: every step either finishes or ends with a visible error, never an endless spinner. */
export const LIMITS = {
  /** No progress event for this long while downloading: the download counts as stalled. */
  stallMs: 30_000,
  /** The whole download. The native side has its own 5-minute limit; this one also covers a lost answer. */
  downloadMs: 6 * 60_000,
  /** Saving open files before the install. After this, the install goes ahead anyway. */
  flushMs: 5_000,
  /** Handing the APK to Android's installer (copying ~5 MB). */
  installStartMs: 30_000,
  /** From the handover to Android's confirmation dialog (or a result). */
  installStatusMs: 30_000,
};

class TimeoutError extends Error {}

/** Rejects with `message` after `ms`, unless `promise` settles first. */
export function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TimeoutError(message)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

interface ApkUpdateState {
  status: ApkUpdateStatus;
  release: ApkRelease | null;
  /** Download progress, 0 to 1, and the bytes so far. */
  progress: number;
  received: number;
  error: string | null;
  /** Downloads the APK, then installs it. */
  update: () => Promise<void>;
  /** Installs the downloaded APK (again, after allowing "install unknown apps" or a failure). */
  install: () => Promise<void>;
  later: () => void;
  skip: () => void;
}

let statusTimer: ReturnType<typeof setTimeout> | undefined;
let statusListener: PluginListenerHandle | undefined;

export const useApkUpdate = create<ApkUpdateState>()((set, get) => {
  const fail = (error: unknown) => {
    clearTimeout(statusTimer);
    set({ status: 'error', error: messageOf(error) });
  };

  /** Android's answers after the handover: confirmation shown, success (the app restarts), cancelled or failed. */
  const listenForStatus = async () => {
    // One listener at a time, replaced on every install attempt.
    void statusListener?.remove();
    statusListener = await AppUpdate.addListener('installStatus', ({ status, message }) => {
      clearTimeout(statusTimer);
      if (status === 'confirm') set({ status: 'confirm' });
      else if (status === 'success') set({ status: 'idle' });
      else if (status === 'cancelled') set({ status: 'ready', error: null });
      else fail(new Error(`Android did not install the update: ${message ?? 'unknown reason'}`));
    });
  };

  return {
    status: 'idle',
    release: null,
    progress: 0,
    received: 0,
    error: null,
    update: async () => {
      const release = get().release;
      if (!release) return;
      set({ status: 'downloading', progress: 0, received: 0, error: null });
      let stall: ReturnType<typeof setTimeout> | undefined;
      let rejectStall: (error: Error) => void = () => undefined;
      const stalled = new Promise<never>((_, reject) => (rejectStall = reject));
      const watch = () => {
        clearTimeout(stall);
        stall = setTimeout(
          () => rejectStall(new TimeoutError(`The download stalled (no data for ${LIMITS.stallMs / 1000} seconds)`)),
          LIMITS.stallMs,
        );
      };
      let listener: PluginListenerHandle | undefined;
      try {
        listener = await AppUpdate.addListener('downloadProgress', ({ received, total }) => {
          watch();
          set({ received, progress: Math.min(received / (total > 0 ? total : release.size || 1), 1) });
        });
        watch();
        await Promise.race([
          withTimeout(
            AppUpdate.download({ url: release.url, sha256: release.sha256 }),
            LIMITS.downloadMs,
            'The download took too long',
          ),
          stalled,
        ]);
        set({ status: 'ready', progress: 1 });
      } catch (error) {
        fail(error);
        return;
      } finally {
        clearTimeout(stall);
        void listener?.remove();
      }
      await get().install();
    },
    install: async () => {
      set({ status: 'installing', error: null });
      // Installing replaces the app and ends it: save open files first, but never wait forever for that.
      await withTimeout(flushAll(), LIMITS.flushMs, 'save').catch(() => undefined);
      try {
        await listenForStatus();
        const { started } = await withTimeout(
          AppUpdate.install(),
          LIMITS.installStartMs,
          'Handing the update to Android took too long',
        );
        if (!started) {
          set({ status: 'permission' });
          return;
        }
        clearTimeout(statusTimer);
        statusTimer = setTimeout(
          () => fail(new Error('Android did not answer. Tap Retry, or install the APK from the release page.')),
          LIMITS.installStatusMs,
        );
      } catch (error) {
        fail(error);
      }
    },
    later: () => {
      clearTimeout(statusTimer);
      set({ status: 'idle' });
    },
    skip: () => {
      const release = get().release;
      if (release) localStorage.setItem(SKIPPED_KEY, release.version);
      clearTimeout(statusTimer);
      set({ status: 'idle' });
    },
  };
});

/** Looks for a newer APK once, on start. Silent when offline, rate-limited or up to date. */
export async function checkApkUpdate(fetchImpl: typeof fetch = fetch): Promise<void> {
  try {
    const { versionName } = await AppUpdate.getInfo();
    const response = await fetchImpl(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } });
    if (!response.ok) return;
    const release = findApkRelease(await response.json(), versionName);
    if (!release || localStorage.getItem(SKIPPED_KEY) === release.version) return;
    useApkUpdate.setState({ status: 'available', release });
  } catch {
    // Offline or no plugin: try again on the next start.
  }
}
