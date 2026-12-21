import { create } from 'zustand';
import { CapacitorHttp } from '@capacitor/core';
import { isNativeApp } from '../../app/pwa/native';
import { compareVersions, parsePackage, type ExtensionPackage } from './package';

/**
 * The first-party extensions: made with Dungeon Manager and released on GitHub, so the settings can list them before
 * they are imported and download or update them from their releases. See docs/concepts/External Extensions.md#First-party extensions
 */
export interface FirstPartyExtension {
  /** The extension id its package registers. */
  id: string;
  name: string;
  description: string;
  /** GitHub `owner/name` of the repository whose releases carry the `.dmext` file. */
  repo: string;
}

export const FIRST_PARTY: FirstPartyExtension[] = [
  {
    id: 'drawsteel',
    name: 'Draw Steel',
    description:
      'The Draw Steel heroic fantasy RPG by MCDM: characteristics, power rolls with tiers, heroic resources, and a Draw Steel example campaign.',
    repo: 'jvonaesch/dungeon-manager-draw-steel',
  },
  {
    id: 'bard',
    name: 'Bard',
    description:
      'Listen to music in the app: local audio files today (Spotify, Deezer and YouTube to come), a Music tab and a playback bar across the window.',
    repo: 'jvonaesch/dungeon-manager-bard',
  },
];

export function isFirstParty(id: string): boolean {
  return FIRST_PARTY.some((e) => e.id === id);
}

export function repoUrl(ext: FirstPartyExtension): string {
  return `https://github.com/${ext.repo}`;
}

export function releasesApi(ext: FirstPartyExtension): string {
  return `https://api.github.com/repos/${ext.repo}/releases?per_page=10`;
}

/** The newest release of an extension that has a `.dmext` file. */
export interface ExtensionRelease {
  version: string;
  /** The file on github.com (the browser downloads it; a page cannot fetch it: no CORS). */
  downloadUrl: string;
  notesUrl: string;
}

interface GitHubRelease {
  tag_name?: unknown;
  draft?: unknown;
  html_url?: unknown;
  assets?: { name?: unknown; browser_download_url?: unknown }[];
}

/** Picks the newest release (drafts skipped, pre-releases included) with a `.dmext` asset from the GitHub answer. */
export function latestRelease(releases: unknown): ExtensionRelease | null {
  let best: ExtensionRelease | null = null;
  for (const release of Array.isArray(releases) ? (releases as GitHubRelease[]) : []) {
    if (!release || release.draft || typeof release.tag_name !== 'string') continue;
    const asset = (release.assets ?? []).find(
      (a) => typeof a?.name === 'string' && a.name.endsWith('.dmext') && typeof a.browser_download_url === 'string',
    );
    if (!asset) continue;
    const version = release.tag_name.replace(/^v/, '');
    if (best && compareVersions(version, best.version) <= 0) continue;
    best = {
      version,
      downloadUrl: asset.browser_download_url as string,
      notesUrl: typeof release.html_url === 'string' ? release.html_url : '',
    };
  }
  return best;
}

/** What the card offers: download it, update it, or nothing (up to date, or the newest release is unknown). */
export function offer(
  installedVersion: string | undefined,
  latest: ExtensionRelease | null,
): 'download' | 'update' | null {
  if (!latest) return null;
  if (installedVersion === undefined) return 'download';
  return compareVersions(latest.version, installedVersion) > 0 ? 'update' : null;
}

interface ReleaseState {
  /** Newest release per extension id; `null` when it has none, missing while not asked yet. */
  latest: Record<string, ExtensionRelease | null>;
  /** Why the releases could not be read, per extension id. */
  errors: Record<string, string>;
  checking: boolean;
}

export const useFirstPartyReleases = create<ReleaseState>()(() => ({ latest: {}, errors: {}, checking: false }));

let checked = false;

/** Asks GitHub for the newest release of every first-party extension, once per app session (or again with `force`). */
export async function checkFirstPartyReleases(force = false): Promise<void> {
  if ((checked && !force) || typeof fetch === 'undefined') return;
  checked = true;
  useFirstPartyReleases.setState({ checking: true });
  const latest: Record<string, ExtensionRelease | null> = {};
  const errors: Record<string, string> = {};
  await Promise.all(
    FIRST_PARTY.map(async (ext) => {
      try {
        const response = await fetch(releasesApi(ext), { headers: { Accept: 'application/vnd.github+json' } });
        if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
        latest[ext.id] = latestRelease(await response.json());
      } catch (e) {
        errors[ext.id] = (e as Error).message || 'GitHub could not be reached';
      }
    }),
  );
  useFirstPartyReleases.setState({ latest, errors, checking: false });
}

interface DesktopDownloads {
  downloadExtension?: (url: string) => Promise<string>;
}

/**
 * Reads the `.dmext` file of a release. GitHub's download host sends no CORS header, so a web page cannot read it:
 * the desktop app fetches it in its main process and the Android app natively; the browser build returns null and
 * the caller lets the browser download the file instead.
 */
export async function fetchReleaseText(release: ExtensionRelease): Promise<string | null> {
  const desktop = (globalThis as unknown as { dungeonManagerDesktop?: DesktopDownloads }).dungeonManagerDesktop;
  if (desktop?.downloadExtension) return desktop.downloadExtension(release.downloadUrl);
  if (isNativeApp()) {
    const response = await CapacitorHttp.get({ url: release.downloadUrl, responseType: 'text' });
    if (response.status >= 400) throw new Error(`GitHub answered ${response.status}`);
    return typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
  }
  return null;
}

/** Checks that a downloaded package is the extension it was downloaded for. */
export function checkDownloaded(
  text: string,
  ext: FirstPartyExtension,
): { ok: true; package: ExtensionPackage } | { ok: false; error: string } {
  const result = parsePackage(text);
  if (!result.ok) return result;
  if (result.package.id !== ext.id)
    return { ok: false, error: `The download is “${result.package.id}”, not the ${ext.name} extension.` };
  return result;
}
