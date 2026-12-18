/**
 * The bundled example campaign (examples/example-campaign), copied into the browser's private storage (OPFS)
 * so it can be explored and edited without picking a folder. See docs/concepts/Campaign Vault.md#Example campaign
 */
// `exhaustive` is required for the hidden `.dungeon-manager/` folder (the example's libraries): without it the glob
// skips dot folders, even when a pattern names them, and the production build then bundles no library files at all.
const files = import.meta.glob('/examples/example-campaign/**/*.{json,md}', {
  query: '?raw',
  import: 'default',
  eager: true,
  exhaustive: true,
}) as Record<string, string>;

export const exampleFiles: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, text]) => [path.replace('/examples/example-campaign/', ''), text]),
);

/** The Draw Steel version of the example campaign (experimental, see docs/concepts/Draw Steel.md#Example campaign). */
const drawSteelFiles = import.meta.glob('/examples/draw-steel-campaign/**/*.{json,md}', {
  query: '?raw',
  import: 'default',
  eager: true,
  exhaustive: true,
}) as Record<string, string>;

export const drawSteelExampleFiles: Record<string, string> = Object.fromEntries(
  Object.entries(drawSteelFiles).map(([path, text]) => [path.replace('/examples/draw-steel-campaign/', ''), text]),
);

export const EXAMPLE_FOLDER = 'Example Campaign';

/** The bundled examples: the D&D 5e one and the Draw Steel one, each in its own browser folder. */
export type ExampleId = 'dnd5e' | 'drawsteel';

export const EXAMPLES: Record<ExampleId, { folder: string; label: string; files: Record<string, string> }> = {
  dnd5e: { folder: EXAMPLE_FOLDER, label: 'Example campaign', files: exampleFiles },
  drawsteel: { folder: 'Draw Steel Example', label: 'Draw Steel example campaign', files: drawSteelExampleFiles },
};

/** Which example a browser folder holds, by its name (the D&D 5e one when it is none of them). */
export function exampleIdOf(folderName: string | undefined): ExampleId {
  return folderName === EXAMPLES.drawsteel.folder ? 'drawsteel' : 'dnd5e';
}

export function opfsAvailable(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.storage?.getDirectory === 'function';
}

async function writeFile(folder: FileSystemDirectoryHandle, path: string, text: string): Promise<void> {
  let dir = folder;
  const parts = path.split('/');
  for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part, { create: true });
  const writable = await (await dir.getFileHandle(parts.at(-1)!, { create: true })).createWritable();
  await writable.write(text);
  await writable.close();
}

/** Reads a file of the folder; null when it is missing. */
async function readFile(folder: FileSystemDirectoryHandle, path: string): Promise<string | null> {
  try {
    let dir = folder;
    const parts = path.split('/');
    for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part);
    return await (await (await dir.getFileHandle(parts.at(-1)!)).getFile()).text();
  } catch {
    return null;
  }
}

/** The bundled library `text` with the entries (by name) of the stored library `stored` that it lacks added to it. */
export function addMissingEntries(stored: string, bundled: string): string | null {
  try {
    const have = JSON.parse(stored) as Record<string, unknown>;
    const want = JSON.parse(bundled) as Record<string, unknown>;
    let changed = false;
    for (const [key, list] of Object.entries(want)) {
      if (!Array.isArray(list)) continue;
      const mine = Array.isArray(have[key]) ? (have[key] as { name?: string }[]) : [];
      const names = new Set(
        mine.map((e) =>
          String(e?.name ?? '')
            .trim()
            .toLocaleLowerCase(),
        ),
      );
      const extra = (list as { name?: string }[]).filter(
        (e) =>
          !names.has(
            String(e?.name ?? '')
              .trim()
              .toLocaleLowerCase(),
          ),
      );
      if (extra.length || !Array.isArray(have[key])) {
        have[key] = [...mine, ...extra];
        changed = true;
      }
    }
    return changed ? JSON.stringify(have, null, 2) + '\n' : null;
  } catch {
    return null;
  }
}

/**
 * Removes the example folder. When the browser refuses (a file is still open somewhere), its entries are removed one
 * by one instead, so no old file survives except the ones that really are locked (those are overwritten afterwards).
 */
async function removeExampleFolder(root: FileSystemDirectoryHandle, name: string): Promise<void> {
  try {
    await root.removeEntry(name, { recursive: true });
    return;
  } catch (e) {
    if ((e as Error).name === 'NotFoundError') return;
  }
  try {
    const folder = await root.getDirectoryHandle(name);
    for await (const key of folder.keys()) await folder.removeEntry(key, { recursive: true }).catch(() => undefined);
  } catch {
    // Nothing to clear.
  }
}

/**
 * Returns the example folder in OPFS, creating it with the bundled files on first use (or when `reset`). A folder made
 * by an older version lacks library files added since: the cards and sheets linked to them would show no content, so
 * missing `.dungeon-manager/` files are added (existing files, and files the user deleted elsewhere, are left alone).
 */
export async function exampleFolder(reset = false, id: ExampleId = 'dnd5e'): Promise<FileSystemDirectoryHandle> {
  const { folder: name, files } = EXAMPLES[id];
  const root = await navigator.storage.getDirectory();
  if (reset) await removeExampleFolder(root, name);
  let fresh = true;
  for await (const key of root.keys()) if (key === name) fresh = false;
  const folder = await root.getDirectoryHandle(name, { create: true });
  // A reset writes every bundled file again, even when the old folder could not be removed completely.
  for (const [path, text] of Object.entries(files)) {
    if (fresh || reset) await writeFile(folder, path, text);
    else if (path.startsWith('.dungeon-manager/')) {
      const stored = await readFile(folder, path);
      const next = stored === null ? text : addMissingEntries(stored, text);
      if (next !== null) await writeFile(folder, path, next);
    }
  }
  return folder;
}
