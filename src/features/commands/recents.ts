import { create } from 'zustand';
import { findNode, useCampaign } from '../campaign/campaignStore';

/**
 * What the palette offers when it opens empty: the files opened lately (kept per campaign in this browser) and the
 * tabs closed in this session, so the last one can be reopened. The workspace feeds it (`noteOpened`, `noteClosed`).
 * See docs/ui/Command Palette.md#Recent items
 */
export const MAX_RECENT = 12;
export const MAX_CLOSED = 20;

interface RecentsState {
  /** Most recently opened first. */
  recent: string[];
  /** Closed tabs, the latest last; in memory only. */
  closed: string[];
}

export const useRecents = create<RecentsState>()(() => ({ recent: [], closed: [] }));

const storageKey = () => {
  const fs = useCampaign.getState().fs;
  return fs ? `dm-recent-files:${fs.name}` : null;
};

function persist(recent: string[]): void {
  const key = storageKey();
  if (key) localStorage.setItem(key, JSON.stringify(recent));
}

function readRecent(): string[] {
  const key = storageKey();
  try {
    const list: unknown = key ? JSON.parse(localStorage.getItem(key) ?? '[]') : [];
    return Array.isArray(list) ? list.filter((p): p is string => typeof p === 'string').slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

/** A file came to the front (opened or focused). */
export function noteOpened(path: string): void {
  const recent = [path, ...useRecents.getState().recent.filter((p) => p !== path)].slice(0, MAX_RECENT);
  useRecents.setState((s) => ({ recent, closed: s.closed.filter((p) => p !== path) }));
  persist(recent);
}

/** A tab of this file was closed by the user (and no other tab shows it). */
export function noteClosed(path: string): void {
  useRecents.setState((s) => ({ closed: [...s.closed.filter((p) => p !== path), path].slice(-MAX_CLOSED) }));
}

/** The files that still exist, most recent first. */
export function recentFiles(): string[] {
  const { tree } = useCampaign.getState();
  return useRecents.getState().recent.filter((p) => findNode(tree, p)?.kind === 'file');
}

/** The tab closed last whose file still exists and is not open again, or null. */
export function lastClosed(isOpen: (path: string) => boolean): string | null {
  const { tree } = useCampaign.getState();
  const closed = useRecents.getState().closed;
  for (let i = closed.length - 1; i >= 0; i--) {
    const path = closed[i]!;
    if (findNode(tree, path)?.kind === 'file' && !isOpen(path)) return path;
  }
  return null;
}

/** Takes a reopened path off the closed list. */
export function forgetClosed(path: string): void {
  useRecents.setState((s) => ({ closed: s.closed.filter((p) => p !== path) }));
}

// Each campaign has its own lists: another campaign starts with its stored recent files and no closed tabs.
useCampaign.subscribe((state, previous) => {
  if (state.fs !== previous.fs) useRecents.setState({ recent: readRecent(), closed: [] });
});
