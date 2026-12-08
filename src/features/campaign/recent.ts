import { createStore, del, get, set } from 'idb-keyval';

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

const store = createStore('dungeon-manager', 'recent-campaigns');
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

type PermissionHandle = FileSystemDirectoryHandle & {
  queryPermission?: (d: { mode: 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (d: { mode: 'readwrite' }) => Promise<PermissionState>;
};

/** Asks the browser for read/write access again; must be called from a user gesture. */
export async function ensurePermission(handle: FileSystemDirectoryHandle): Promise<boolean> {
  const h = handle as PermissionHandle;
  if (!h.queryPermission || !h.requestPermission) return true;
  if ((await h.queryPermission({ mode: 'readwrite' })) === 'granted') return true;
  return (await h.requestPermission({ mode: 'readwrite' })) === 'granted';
}
