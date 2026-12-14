/**
 * The bundled example campaign (examples/example-campaign), copied into the browser's private storage (OPFS)
 * so it can be explored and edited without picking a folder. See docs/concepts/Campaign Vault.md#Example campaign
 */
// The second pattern is for the hidden `.dungeon-manager/` folder (the example's libraries): a `**` skips dot folders.
const files = import.meta.glob(
  ['/examples/example-campaign/**/*.{json,md}', '/examples/example-campaign/.dungeon-manager/*.json'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
) as Record<string, string>;

export const exampleFiles: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, text]) => [path.replace('/examples/example-campaign/', ''), text]),
);

export const EXAMPLE_FOLDER = 'Example Campaign';

export function opfsAvailable(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.storage?.getDirectory === 'function';
}

/** Returns the example folder in OPFS, creating it with the bundled files on first use (or when `reset`). */
export async function exampleFolder(reset = false): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory();
  if (reset) await root.removeEntry(EXAMPLE_FOLDER, { recursive: true }).catch(() => undefined);
  let fresh = true;
  for await (const key of root.keys()) if (key === EXAMPLE_FOLDER) fresh = false;
  const folder = await root.getDirectoryHandle(EXAMPLE_FOLDER, { create: true });
  if (fresh) {
    for (const [path, text] of Object.entries(exampleFiles)) {
      let dir = folder;
      const parts = path.split('/');
      for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part, { create: true });
      const writable = await (await dir.getFileHandle(parts.at(-1)!, { create: true })).createWritable();
      await writable.write(text);
      await writable.close();
    }
  }
  return folder;
}
