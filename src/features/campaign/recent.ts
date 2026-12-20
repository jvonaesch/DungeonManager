import type { ExampleId } from './example';
import { del, get, set } from 'idb-keyval';
import { createSafeStore } from './idbStore';
import type { NativeFolder } from './fs/nativeFs';

/**
 * Recently opened campaign folders. Folder handles can only be stored in IndexedDB (not localStorage).
 * See docs/concepts/Campaign Vault.md#Recent campaigns
 */
export interface RecentCampaign {
  id: string;
  name: string;
  handle: FileSystemDirectoryHandle;
  openedAt: number;
}

const store = createSafeStore('dungeon-manager', 'recent-campaigns');
const KEY = 'list';
const MAX = 8;

export async function listRecent(): Promise<RecentCampaign[]> {
  try {
    return ((await get<RecentCampaign[]>(KEY, store)) ?? []).sort((a, b) => b.openedAt - a.openedAt);
  } catch {
    return [];
  }
}

export async function rememberRecent(handle: FileSystemDirectoryHandle): Promise<RecentCampaign[]> {
  const list = await listRecent();
  const kept: RecentCampaign[] = [];
  for (const item of list) {
    // isSameEntry tells whether two handles point to the same folder.
    if (!(await item.handle.isSameEntry(handle).catch(() => false))) kept.push(item);
  }
  const next = [{ id: crypto.randomUUID(), name: handle.name, handle, openedAt: Date.now() }, ...kept].slice(0, MAX);
  await set(KEY, next, store);
  return next;
}

export async function forgetRecent(id: string): Promise<RecentCampaign[]> {
  const next = (await listRecent()).filter((r) => r.id !== id);
  if (next.length) await set(KEY, next, store);
  else await del(KEY, store);
  return next;
}

/**
 * The campaign that is open right now, so a reload or the next start opens it again. Stored next to the recent
 * list (one IndexedDB store). Read-only snapshots are not remembered: their files only live in memory.
 * See docs/concepts/Campaign Vault.md#Reopening on start
 */
export type OpenCampaign =
  | { kind: 'folder'; handle: FileSystemDirectoryHandle }
  /** A folder picked in the Android app (see nativeRecent.ts). */
  | { kind: 'native'; folder: NativeFolder }
  | { kind: 'browser'; name: string }
  /** `example` absent: the D&D 5e example (all versions before Draw Steel). */
  | { kind: 'example'; example?: ExampleId };

const OPEN_KEY = 'open';

export async function loadOpenCampaign(): Promise<OpenCampaign | null> {
  try {
    return (await get<OpenCampaign>(OPEN_KEY, store)) ?? null;
  } catch {
    return null;
  }
}

export async function rememberOpenCampaign(open: OpenCampaign | null): Promise<void> {
  try {
    if (open) await set(OPEN_KEY, open, store);
    else await del(OPEN_KEY, store);
  } catch {
    // Private windows may refuse IndexedDB: the campaign simply isn't reopened next time.
  }
}

type PermissionHandle = FileSystemDirectoryHandle & {
  queryPermission?: (d: { mode: 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (d: { mode: 'readwrite' }) => Promise<PermissionState>;
};

/** Whether read/write access is still granted, without asking (works without a user gesture). */
export async function hasPermission(handle: FileSystemDirectoryHandle): Promise<boolean> {
  const h = handle as PermissionHandle;
  if (!h.queryPermission) return true;
  return (await h.queryPermission({ mode: 'readwrite' }).catch(() => 'denied')) === 'granted';
}

/** Asks the browser for read/write access again; must be called from a user gesture. */
export async function ensurePermission(handle: FileSystemDirectoryHandle): Promise<boolean> {
  const h = handle as PermissionHandle;
  if (!h.queryPermission || !h.requestPermission) return true;
  if ((await h.queryPermission({ mode: 'readwrite' })) === 'granted') return true;
  return (await h.requestPermission({ mode: 'readwrite' })) === 'granted';
}
