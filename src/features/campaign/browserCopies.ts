import { fileSave } from 'browser-fs-access';
import type { CampaignFs, TreeNode } from './fs/types';
import { isImagePath } from './fs/paths';
import { createZip, type ZipEntry } from './zip';

/**
 * Browser copies: campaign folders copied into the browser's private storage (OPFS) for browsers that
 * cannot write to folders on disk (Firefox, Safari), and exporting any campaign as a .zip.
 * See docs/concepts/Browser Support.md
 */

/** OPFS folder that holds the browser copies (the example campaign lives next to it). */
export const BROWSER_COPIES_FOLDER = 'Campaigns';

/** Files of a picked folder, by campaign-relative path: JSON as text, images as blobs. */
export type FolderFiles = Record<string, string | Blob>;

/**
 * Turns the files of `<input webkitdirectory>` (browser-fs-access `directoryOpen`) into campaign files.
 * Only JSON files and images are kept. Returns the folder name and the files.
 */
export async function readPickedFolder(files: File[]): Promise<{ name: string; files: FolderFiles }> {
  const contents: FolderFiles = {};
  let name = 'Campaign';
  for (const file of files) {
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const [top, ...rest] = rel.split('/');
    name = top;
    if (!rest.length) continue;
    if (rel.toLowerCase().endsWith('.json')) contents[rest.join('/')] = await file.text();
    else if (isImagePath(rel)) contents[rest.join('/')] = file;
  }
  return { name, files: contents };
}

/** Writes all files into a campaign (creating folders as needed). */
export async function copyFiles(target: CampaignFs, files: FolderFiles): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    if (typeof content === 'string') await target.writeText(path, content);
    else await target.writeBlob(path, content);
  }
}

/** First name of `wanted`, `wanted (2)`, `wanted (3)`, ... not in `taken`. */
export function uniqueName(wanted: string, taken: string[]): string {
  const lower = new Set(taken.map((t) => t.toLowerCase()));
  if (!lower.has(wanted.toLowerCase())) return wanted;
  for (let i = 2; ; i++) if (!lower.has(`${wanted} (${i})`.toLowerCase())) return `${wanted} (${i})`;
}

async function copiesRoot(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle(BROWSER_COPIES_FOLDER, { create: true });
}

/** Names of the campaigns stored in this browser, sorted. */
export async function listBrowserCopies(): Promise<string[]> {
  try {
    const names: string[] = [];
    for await (const [name, entry] of (await copiesRoot()).entries()) if (entry.kind === 'directory') names.push(name);
    return names.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  } catch {
    return [];
  }
}

/** Creates a new, empty browser copy folder named after `wanted` (made unique). */
export async function createBrowserCopy(wanted: string): Promise<FileSystemDirectoryHandle> {
  // Ask the browser not to clear its storage under pressure (best effort; some browsers ask the user).
  await navigator.storage.persist?.().catch(() => false);
  const name = uniqueName(wanted, await listBrowserCopies());
  return (await copiesRoot()).getDirectoryHandle(name, { create: true });
}

export async function browserCopy(name: string): Promise<FileSystemDirectoryHandle> {
  return (await copiesRoot()).getDirectoryHandle(name);
}

export async function deleteBrowserCopy(name: string): Promise<void> {
  await (await copiesRoot()).removeEntry(name, { recursive: true });
}

/** Every file of the campaign, hidden app files (`.dungeon-manager/`) included, as ZIP entries under `folder/`. */
export async function campaignZipEntries(fs: CampaignFs, folder: string): Promise<ZipEntry[]> {
  const entries: ZipEntry[] = [];
  const walk = async (nodes: TreeNode[]) => {
    for (const node of nodes) {
      if (node.kind === 'directory') await walk(node.children);
      else {
        const blob = await fs.readBlob(node.path);
        entries.push({
          path: `${folder}/${node.path}`,
          data: new Uint8Array(await blob.arrayBuffer()),
          // MemoryFs uses a counter instead of real times.
          date: node.lastModified > 1e11 ? new Date(node.lastModified) : undefined,
        });
      }
    }
  };
  await walk(await fs.readTree(true));
  return entries;
}

/** Downloads the whole campaign as `<name>.zip` (a save dialog where the browser has one). */
export async function exportCampaign(fs: CampaignFs): Promise<void> {
  const zip = createZip(await campaignZipEntries(fs, fs.name));
  await fileSave(new Blob([zip], { type: 'application/zip' }), {
    fileName: `${fs.name}.zip`,
    extensions: ['.zip'],
    description: 'Campaign archive',
    id: 'campaign-export',
  });
}
