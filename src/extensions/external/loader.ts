import { create } from 'zustand';
import { getExtension, registerExtension, unregisterExtension } from '../../systems/registry';
import type { Extension } from '../../systems/types';
import * as host from './hostApi';
import { unregisterCommandsOf } from '../../features/commands/registry';
import { listInstalled, removeInstalled, setInstalledEnabled, storeInstalled } from './installed';
import { compareVersions, parsePackage, type ExtensionPackage } from './package';

/**
 * Loads imported extensions: runs the script of a package against the host API, registers the extension and its
 * styles, and keeps the list the settings show. See docs/concepts/External Extensions.md#Loading
 */
export interface ExternalExtensionInfo {
  id: string;
  name: string;
  version: string;
  description: string;
  homepage?: string;
  enabled: boolean;
  /** Registered right now. */
  loaded: boolean;
  /** Why it could not be loaded. */
  error?: string;
}

interface ExternalState {
  items: ExternalExtensionInfo[];
  ready: boolean;
}

export const useExternalExtensions = create<ExternalState>()(() => ({ items: [], ready: false }));

declare global {
  var DungeonManagerHost: typeof host | undefined;
}

/**
 * Runs the bundle and returns what it exports. Imported extensions run with the same rights as the app itself (there
 * is no sandbox yet), which is why importing asks first. See docs/concepts/External Extensions.md#Trust
 */
function runScript(script: string): { default?: Extension } {
  globalThis.DungeonManagerHost = host;
  // The bundle is an IIFE that assigns `var DungeonManagerExtension`.
  const run = new Function(
    `${script}\n;return typeof DungeonManagerExtension === 'undefined' ? undefined : DungeonManagerExtension;`,
  );
  return run() as { default?: Extension };
}

function styleElement(id: string): HTMLStyleElement | null {
  return document.head.querySelector<HTMLStyleElement>(`style[data-extension="${CSS.escape(id)}"]`);
}

/** Registers the extension of a package; throws with a readable message when the script is not a valid extension. */
export function loadPackage(pkg: ExtensionPackage): Extension {
  let exported: { default?: Extension } | undefined;
  try {
    exported = runScript(pkg.script);
  } catch (e) {
    throw new Error(`The script failed to run: ${(e as Error).message}`, { cause: e });
  }
  const extension = exported?.default;
  if (!extension || typeof extension !== 'object') throw new Error('The script does not export an extension.');
  if (extension.id !== pkg.id) throw new Error(`The script registers “${extension.id}”, not “${pkg.id}”.`);
  const loaded: Extension = {
    ...extension,
    name: extension.name || pkg.name,
    description: extension.description || pkg.description,
    // Importing is the opt-in: an imported extension is never hidden behind the experimental switch.
    experimental: false,
    systems: extension.systems?.map((system) => ({ ...system, experimental: false })),
    external: true,
    version: pkg.version,
    examples: pkg.examples,
  };
  styleElement(pkg.id)?.remove();
  if (pkg.styles) {
    const style = document.createElement('style');
    style.dataset.extension = pkg.id;
    style.textContent = pkg.styles;
    document.head.append(style);
  }
  registerExtension(loaded);
  return loaded;
}

export function unloadPackage(id: string): void {
  unregisterExtension(id);
  unregisterCommandsOf(id);
  styleElement(id)?.remove();
}

function info(pkg: ExtensionPackage, enabled: boolean, error?: string): ExternalExtensionInfo {
  return {
    id: pkg.id,
    name: pkg.name,
    version: pkg.version,
    description: pkg.description,
    homepage: pkg.homepage,
    enabled,
    loaded: enabled && !error && !!getExtension(pkg.id),
    error,
  };
}

function put(item: ExternalExtensionInfo): void {
  useExternalExtensions.setState((s) => ({
    items: s.items.some((i) => i.id === item.id)
      ? s.items.map((i) => (i.id === item.id ? item : i))
      : [...s.items, item],
  }));
}

/** Loads the imported extensions that are switched on; called once before the app renders. Never throws. */
export async function loadInstalledExtensions(): Promise<void> {
  const installed = await listInstalled();
  const items: ExternalExtensionInfo[] = [];
  for (const entry of installed) {
    let error: string | undefined;
    if (entry.enabled) {
      try {
        loadPackage(entry.package);
      } catch (e) {
        error = (e as Error).message;
      }
    }
    items.push(info(entry.package, entry.enabled, error));
  }
  useExternalExtensions.setState({ items, ready: true });
}

export type ImportResult =
  { ok: true; package: ExtensionPackage; update: 'new' | 'newer' | 'same' | 'older' } | { ok: false; error: string };

/** Reads a `.dmext` file without installing it, so the settings can ask before running its code. */
export async function inspectPackageFile(file: File): Promise<ImportResult> {
  const result = parsePackage(await file.text());
  if (!result.ok) return result;
  const old = useExternalExtensions.getState().items.find((i) => i.id === result.package.id);
  const update = !old
    ? 'new'
    : compareVersions(result.package.version, old.version) > 0
      ? 'newer'
      : compareVersions(result.package.version, old.version) < 0
        ? 'older'
        : 'same';
  return { ok: true, package: result.package, update };
}

/**
 * What importing a package file does, by how it compares to the imported one. `confirm`: the first import, with the
 * trust warning. An extension imported before is updated right away (`update`), also with the same version; only an
 * older one asks (`older`). A first-party extension never quietly gets replaced by a file (it updates from its
 * releases): the same version is refused (`same`), any other asks with the trust warning (`replace`).
 * See docs/concepts/External Extensions.md#Using one
 */
export type ImportStep = 'confirm' | 'update' | 'older' | 'same' | 'replace';

export function importStep(update: 'new' | 'newer' | 'older' | 'same', firstParty: boolean): ImportStep {
  if (update === 'new') return 'confirm';
  if (firstParty) return update === 'same' ? 'same' : 'replace';
  return update === 'older' ? 'older' : 'update';
}

/** Stores a checked package and switches it on (an update keeps the old switch). Returns an error text, or null. */
export async function installPackage(pkg: ExtensionPackage): Promise<string | null> {
  await storeInstalled(pkg);
  const entry = (await listInstalled()).find((i) => i.package.id === pkg.id)!;
  unloadPackage(pkg.id);
  let error: string | undefined;
  if (entry.enabled) {
    try {
      loadPackage(pkg);
    } catch (e) {
      error = (e as Error).message;
    }
  }
  put(info(pkg, entry.enabled, error));
  return error ?? null;
}

export async function setExtensionEnabled(id: string, enabled: boolean): Promise<void> {
  await setInstalledEnabled(id, enabled);
  const entry = (await listInstalled()).find((i) => i.package.id === id);
  if (!entry) return;
  unloadPackage(id);
  let error: string | undefined;
  if (enabled) {
    try {
      loadPackage(entry.package);
    } catch (e) {
      error = (e as Error).message;
    }
  }
  put(info(entry.package, enabled, error));
}

export async function removeExtension(id: string): Promise<void> {
  await removeInstalled(id);
  unloadPackage(id);
  useExternalExtensions.setState((s) => ({ items: s.items.filter((i) => i.id !== id) }));
}
