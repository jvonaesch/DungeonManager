import { createStore, del, get, set } from 'idb-keyval';
import type { ExtensionPackage } from './package';

/**
 * The imported extensions, kept in the browser's IndexedDB (which the PWA, the desktop app and the Android app all
 * have) as the package they came in, so they start with the app without the file. See docs/concepts/External Extensions.md#Storage
 */
export interface InstalledExtension {
  package: ExtensionPackage;
  enabled: boolean;
  installedAt: number;
}

const store = createStore('dungeon-manager', 'extensions');
const KEY = 'installed';

export async function listInstalled(): Promise<InstalledExtension[]> {
  try {
    return (await get<InstalledExtension[]>(KEY, store)) ?? [];
  } catch {
    return [];
  }
}

async function save(list: InstalledExtension[]): Promise<void> {
  if (list.length) await set(KEY, list, store);
  else await del(KEY, store);
}

/** Adds a package or replaces the one with the same id (an update); the switch stays as it was. */
export async function storeInstalled(pkg: ExtensionPackage): Promise<void> {
  const list = await listInstalled();
  const old = list.find((i) => i.package.id === pkg.id);
  const entry: InstalledExtension = { package: pkg, enabled: old?.enabled ?? true, installedAt: Date.now() };
  await save(old ? list.map((i) => (i === old ? entry : i)) : [...list, entry]);
}

export async function setInstalledEnabled(id: string, enabled: boolean): Promise<void> {
  await save((await listInstalled()).map((i) => (i.package.id === id ? { ...i, enabled } : i)));
}

export async function removeInstalled(id: string): Promise<void> {
  await save((await listInstalled()).filter((i) => i.package.id !== id));
}

/**
 * Whether imported extensions can be kept on this device: IndexedDB must work (it does not in some private windows
 * and locked-down browsers). The settings only offer the import where this is true.
 */
export async function canStoreExtensions(): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return false;
  try {
    await set('probe', 1, store);
    await del('probe', store);
    return true;
  } catch {
    return false;
  }
}
