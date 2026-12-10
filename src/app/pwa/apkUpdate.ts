import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { create } from 'zustand';
import { flushAll } from '../../features/documents/documentStore';
import { compareVersions, parseVersion } from './version';

/**
 * Android app updates from GitHub releases: on start, look for a newer release with an APK, offer it, download it
 * (native, SHA-256 checked) and open Android's installer. Android only installs it over the app when it is signed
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

export type ApkUpdateStatus = 'idle' | 'available' | 'downloading' | 'ready' | 'permission' | 'error';

interface ApkUpdateState {
  status: ApkUpdateStatus;
  release: ApkRelease | null;
  /** Download progress, 0 to 1. */
  progress: number;
  error: string | null;
  /** Downloads the APK, then opens the installer. */
  update: () => Promise<void>;
  /** Opens the installer on the downloaded APK (again, after allowing "install unknown apps"). */
  install: () => Promise<void>;
  later: () => void;
  skip: () => void;
}

export const useApkUpdate = create<ApkUpdateState>()((set, get) => ({
  status: 'idle',
  release: null,
  progress: 0,
  error: null,
  update: async () => {
    const release = get().release;
    if (!release) return;
    set({ status: 'downloading', progress: 0, error: null });
    const listener = await AppUpdate.addListener('downloadProgress', ({ received, total }) =>
      set({ progress: Math.min(received / (total > 0 ? total : release.size || 1), 1) }),
    );
    try {
      await AppUpdate.download({ url: release.url, sha256: release.sha256 });
      set({ status: 'ready', progress: 1 });
    } catch (error) {
      set({ status: 'error', error: error instanceof Error ? error.message : String(error) });
      return;
    } finally {
      void listener.remove();
    }
    await get().install();
  },
  install: async () => {
    // Installing replaces the app and ends it: save open files first.
    await flushAll();
    try {
      const { started } = await AppUpdate.install();
      set({ status: started ? 'ready' : 'permission' });
    } catch (error) {
      set({ status: 'error', error: error instanceof Error ? error.message : String(error) });
    }
  },
  later: () => set({ status: 'idle' }),
  skip: () => {
    const release = get().release;
    if (release) localStorage.setItem(SKIPPED_KEY, release.version);
    set({ status: 'idle' });
  },
}));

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
