import { del, get, set } from 'idb-keyval';
import { createSafeStore } from './idbStore';
import type { NativeFolder } from './fs/nativeFs';

/**
 * Recently opened campaign folders in the Android app. They are stored as folder URIs (the app keeps access
 * to them, see CampaignFolderPlugin.java), next to the browser's recent folder handles (recent.ts).
 * See docs/setup/Android App.md#Campaign folders
 */
export interface NativeRecent extends NativeFolder {
  id: string;
  openedAt: number;
}

const store = createSafeStore('dungeon-manager', 'recent-campaigns');
const KEY = 'native-list';
const MAX = 8;

const same = (a: NativeFolder, b: NativeFolder) => a.uri === b.uri && (a.base ?? '') === (b.base ?? '');

export async function listNativeRecent(): Promise<NativeRecent[]> {
  try {
    return ((await get<NativeRecent[]>(KEY, store)) ?? []).sort((a, b) => b.openedAt - a.openedAt);
  } catch {
    return [];
  }
}

export async function rememberNativeRecent(folder: NativeFolder): Promise<NativeRecent[]> {
  const kept = (await listNativeRecent()).filter((r) => !same(r, folder));
  const entry = { ...folder, base: folder.base ?? '', id: crypto.randomUUID(), openedAt: Date.now() };
  const next = [entry, ...kept].slice(0, MAX);
  await set(KEY, next, store);
  return next;
}

/** Removes an entry; returns the new list and whether another entry still uses the same folder URI. */
export async function forgetNativeRecent(id: string): Promise<{ list: NativeRecent[]; uri?: string; shared: boolean }> {
  const all = await listNativeRecent();
  const gone = all.find((r) => r.id === id);
  const list = all.filter((r) => r.id !== id);
  if (list.length) await set(KEY, list, store);
  else await del(KEY, store);
  return { list, uri: gone?.uri, shared: !!gone && list.some((r) => r.uri === gone.uri) };
}
